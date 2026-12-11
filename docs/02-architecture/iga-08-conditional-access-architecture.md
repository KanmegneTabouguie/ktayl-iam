# Architecture — Conditional Access / Risk-Based Authentication (IGA-08)

> **BMAD/SA artefact.** How Conditional Access fits the custom platform: it adds a **tier → Authentik
> policy/flow binding** layer over the existing `Application.tier` model and **reuses** the provisioning +
> reconcile paths and the Authentik API client. Authentik owns the **enforcement** (MFA, session, geo
> conditions in its native flows); the platform owns the **binding decision** (which policy a tier requires)
> and the **governance** (drift, audit, tier-change). It does **not** re-implement authentication.
> Elaborates [PRD](../01-product/iga-08-conditional-access-prd.md) + [ADR-019](./adr/000-index.md#adr-019). **Status: DRAFT.**

## 1. Where Conditional Access sits (the division of labour)

```
   App onboarded / provisioned ──► ktayl-IAM (binding authority) ──bind tier's policy──► Authentik Application
        tier = restricted                    │                                               │
        │  reconcile re-binds on drift        │ decides WHICH policy per tier                 ▼
        └──────────────────────────────────── Authentik ENFORCES at login (MFA / session / geo — native flows)
```

- **ktayl-IAM owns**: the tier→policy **mapping** (config), **binding** the right policy to each Authentik
  application, detecting + correcting **binding drift**, the **tier-change** governance, the **audit**, and
  the PIM **step-up verification**. It *decides and binds*; it never evaluates risk itself.
- **Authentik enforces**: the MFA stage, session duration, geo/IP, and any risk policy — all in its **native
  flows**. The enforcement point stays single (ADR-001). The platform binds; Authentik gates the login.

## 2. Policy-binding state machine (per application)

```mermaid
stateDiagram-v2
    [*] --> Unbound: app in catalog, access not yet provisioned
    Unbound --> Bound: provision -> bind the tier's policy to the Authentik app
    Bound --> Rebinding: tier changed (governed + audited)
    Rebinding --> Bound: policy for the new tier bound
    Bound --> Drift: bound policy removed/changed out-of-band
    Drift --> Bound: reconcile re-binds + alerts
```

**Invariants.** A **restricted** app is **never** `Bound` to anything weaker than MFA (SEC-C2); a tier change
**atomically** re-binds (no window where a downgraded app keeps a stale strong policy, no silent downgrade of
an upgraded one, SEC-C5); drift is **fail-safe toward stronger** — reconcile restores the tier's required
policy, it never relaxes.

## 3. Data model delta (minimal — the tier already exists)

### `Application` — already carries `tier`
No new column for the tier itself (`tier: public | internal | restricted` exists). Add a nullable
**`authentik_policy_ref`** (the bound Authentik PolicyBinding id) so the platform can detect drift / unbind
deterministically instead of re-deriving it each reconcile.

| Column | Type | Meaning |
|---|---|---|
| `authentik_policy_ref` | varchar, nullable | the bound Authentik PolicyBinding id (null = not yet bound) |

### Tier → policy mapping (configuration, not a table)
A config map (env-driven, like the rest of `configuration.ts`) resolves a tier to the Authentik policy/flow
to bind. **No runtime table** — the mapping is a governed deployment artefact, not user data.

| Tier | Bound Authentik policy/flow | Effect at login |
|---|---|---|
| `public` | none | authenticated session only (or anonymous where the app allows) |
| `internal` | baseline authenticated binding | valid SSO session required |
| `restricted` | **MFA-required** flow + stricter session | MFA challenge + shorter session lifetime |

### Admin MFA + PIM step-up
No new entity — admin MFA enrollment is an **Authentik flow** assignment; the PIM step-up reuses the existing
`activation.step_up_verified` field (ADR-018) and verifies it against Authentik's `auth_time`/`acr`.

## 4. Key flows

1. **Bind at provision** — when an application's access is provisioned, resolve `tier → policy` and **bind**
   the policy to the Authentik application (new `authentik.client` PolicyBinding call); store
   `authentik_policy_ref`. Idempotent: an already-correct binding is a no-op.
2. **Restricted enforcement** — a `restricted` app is bound to the **MFA-required** flow → Authentik
   challenges MFA at login. The platform does nothing at login time; it only bound the policy.
3. **Binding drift** — the **reconcile** loop (reuse `sync.service` reconcile) compares each app's bound
   policy to the one its tier requires: **missing / weaker / wrong** → **re-bind** + alert (T20). Never
   relaxes a binding (fail-safe toward stronger).
4. **Tier change** — changing an app's `tier` (admin, governed) **re-binds** the policy to the new tier
   **atomically** + writes an audit row (who / old / new). A downgrade restricted→internal removes the MFA
   requirement *only* through this audited path (T21).
5. **Mandatory admin MFA** — the admin group is bound to an Authentik **MFA-enrollment** flow; the platform
   surfaces any admin lacking enrolled MFA (read `getUserMfaDevices`-style check) to IT (SEC-C3).
6. **PIM step-up (completes ADR-018)** — for a `requires_mfa` activation, `verifyStepUp` checks a **fresh**
   Authentik authentication (`auth_time` within a short bound / required `acr`); only a fresh step-up sets
   `step_up_verified` → `maybeOpen` provisions the window. Stale/absent → stays `pending` (SEC-C4, fail-closed).
7. **Evidence** — the applied policy per app is surfaced in who-has-what / catalog + the audit export; every
   bind / re-bind / tier-change / admin-MFA gap is audit-logged.

## 5. Reuse map (why this is Path B, not greenfield)

| Conditional-Access need | Reused building block |
|---|---|
| Decide the policy per app | the existing **`Application.tier`** model (no new concept) |
| Talk to Authentik | the **`authentik.client`** — extended with PolicyBinding + MFA-device reads |
| Bind at provision | the existing **provisioning path** (`sync.service.provision`) |
| Detect binding drift | the existing **reconcile** loop (add a policy-binding diff) |
| MFA / session / geo / risk | **Authentik native flows** — authored, not re-implemented (ADR-019) |
| PIM step-up | the existing `activation.step_up_verified` + Authentik `auth_time`/`acr` |
| Evidence | the existing **append-only audit** + who-has-what |

## 6. Security (threat model additions — continues PIM's T12–T16)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T17 | Spoofing | reach a restricted app with a password only (no MFA) | restricted tier bound to an MFA flow at provision; enforced by Authentik (SEC-C2) |
| T18 | Elevation | an admin account without MFA | mandatory admin-MFA enrollment flow + a missing-MFA report (SEC-C3) |
| T19 | Spoofing | replay a stale session as a PIM "step-up" | verify **freshness** (`auth_time`/`acr` bound); stale → fail-closed (SEC-C4) |
| T20 | Tampering | unbind an app's policy out-of-band (silently drop MFA) | reconcile detects the missing/weaker binding → re-binds + alerts (FR-CA-4) |
| T21 | Elevation | downgrade a restricted app's tier to dodge MFA | tier change is governed + audited + atomic re-bind (SEC-C5); no ungoverned path |

## 7. Operational

- **Binding latency** = the provision/reconcile cycle; a newly-provisioned restricted app has its MFA policy
  bound on provision, with reconcile as the backstop (AVL-C1).
- **Authored-once Authentik flows** — the MFA-required flow + the admin-MFA-enrollment flow are authored in
  Authentik (ak-shell, mirroring an existing flow) and referenced by the config mapping; they are a
  **deployment artefact**, versioned alongside the mapping.
- **BYOD boundary (explicit).** No device-posture condition (no MDM — `project-governance.md`); identity is
  the perimeter, so MFA + session/geo carry the control. This is an accepted, documented scope line, not a gap.
- **Prod gate** — Path B/C: full L0–L4 + the **live QA gate** (restricted app challenges MFA; admin without
  MFA blocked; PIM step-up required; drift re-bound — on the deployed dev) before promotion; T17–T21 are
  security-gate blockers.
