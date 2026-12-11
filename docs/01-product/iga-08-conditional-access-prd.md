# PRD — Conditional Access / Risk-Based Authentication (IGA-08)

> **BMAD artefact — EPIC PRD.** The product contract for the Identity-Protection layer on the
> custom-built access-governance platform. Elaborates the epic **IGA-08** (board #17)
> + [ADR-019](../02-architecture/adr/000-index.md#adr-019). **Status: DRAFT for review.**

## 1. Problem & goal

Access is **static** today: once a role is approved it is granted until revoked — there is **no condition
on *how* or *from where* the user authenticates**. There is no enforced MFA, no geo/IP/session condition, no
tier-aware policy, and MFA enrollment is not mandatory even for admins. This is the biggest gap versus the
reference model (Workflow 2: *password + MFA + device + location + risk level*) and a direct **audit / DORA**
finding — strong authentication is not enforced on sensitive applications, and a leaked password alone is
enough to reach them.

**Goal:** add the **context/risk policy layer** — MFA enforcement, session/geo conditions, and
**tier-aware policy binding** — so access becomes **conditional on the authentication context**, not just on
whether the user holds the role. Authentication stays **delegated to Authentik** (ADR-001); this epic is an
**orchestration + a thin binding layer** that makes the governance platform the **binding authority** over
Authentik's native flows/policies — it does **not** re-implement authentication.

## 2. Core concept (tier drives the policy binding)

```
Application.tier  (public | internal | restricted)   ← already modelled on the catalog
   └── selects an Authentik policy/flow binding        ← the platform binds it when the app is provisioned
          └── Authentik ENFORCES it at login            (MFA / session / geo — native flows, single enforcement point)
                 └── the applied policy is surfaced per app in who-has-what + audit   (governed + auditable)
```

- **Tier** — each application already carries a `tier` (`public` / `internal` / `restricted`). It expresses
  network + sensitivity; this epic makes it **drive authentication strength**.
- **Policy binding** — a tier maps to an **Authentik policy/flow** (e.g. restricted → require MFA + stricter
  session). The platform **binds** the right policy to the Authentik application when its group is provisioned.
- **Mandatory admin MFA** — users in the admin group must have MFA enrolled (enforced via an Authentik flow),
  independent of tier.
- **Step-up (PIM tie-in)** — a privileged/JIT activation flagged `requires_mfa` (ADR-018) requires a **fresh**
  Authentik step-up; this epic implements that verification (completes the IGA-07 placeholder).

## 3. In scope (epic)

| # | Capability |
|---|---|
| Tier→policy mapping | each tier (public/internal/restricted) maps to an Authentik policy/flow binding (config-driven) |
| Bind at provision | provisioning an app's access binds the tier-appropriate policy to the Authentik application |
| Restricted = strong auth | restricted-tier apps require **MFA** (+ stricter session); internal = baseline; public = none |
| Binding drift | reconcile detects + corrects an app whose bound policy ≠ the one its tier requires |
| Mandatory admin MFA | users in the admin group must have MFA enrolled (Authentik flow) |
| PIM step-up MFA | a `requires_mfa` activation (ADR-018) requires a **fresh** Authentik step-up — completes FR-PIM-5 |
| Tier-change governance | changing an app's tier re-binds its policy and is audited |
| Policy evidence | the applied policy per app is surfaced in who-has-what + audit + export |

## 4. Out of scope (this epic)

- A **bespoke risk engine / ML anomaly scoring** inside the platform — that duplicates Authentik and splits
  the enforcement point (rejected in ADR-019). Risk conditions are authored **in Authentik flows**.
- **Device posture / MDM compliance** conditions — ktayl is **BYOD with no managed endpoints**
  (`project-governance.md`), so there is no device-compliance signal to gate on. Identity *is* the perimeter
  → we rely on MFA + session/geo, not device trust. Revisit only if endpoints come in-scope.
- Re-implementing MFA/TOTP/WebAuthn — those are **Authentik-native**; we orchestrate, not rebuild.
- Per-app ad-hoc MFA toggles outside the tier model (not governed, not auditable centrally — rejected).

## 5. Functional requirements

- **FR-CA-1** A **tier→policy mapping** is defined (config): each `tier` maps to an Authentik policy/flow
  binding (`restricted` → MFA + stricter session; `internal` → baseline authenticated; `public` → none).
- **FR-CA-2** Provisioning an application's access **binds** the tier-appropriate Authentik policy to the
  Authentik application (idempotent — reuses the provisioning path, not a per-membership action).
- **FR-CA-3** A **restricted**-tier app **requires MFA** at login (server-bound, enforced by Authentik);
  `internal` requires an authenticated session; `public` adds no condition.
- **FR-CA-4** The **reconcile** loop detects an application whose **bound policy ≠ the policy its tier
  requires** (unbound out-of-band, or tier changed without re-bind) → **re-binds + alerts** (drift).
- **FR-CA-5** A user in the **admin group** must have **MFA enrolled**; enrollment is enforced via an
  Authentik flow and a missing-MFA admin is surfaced to IT.
- **FR-CA-6** A PIM activation on a role flagged `requires_mfa` (ADR-018) requires a **fresh** Authentik
  step-up MFA; the platform verifies freshness before opening the window (unmet → stays `pending`, SEC-P5).
- **FR-CA-7** Changing an application's **tier** re-binds its policy to match the new tier and writes an
  **audit** entry (who / old tier / new tier).
- **FR-CA-8** The **applied policy per application** is surfaced in the who-has-what / catalog views and the
  **audit export** (so an auditor sees which apps enforce MFA and which don't).

## 6. Non-functional (security dominates — this is the authentication gate)

| ID | NFR | Target |
|---|---|---|
| SEC-C1 | Single enforcement point | all auth conditions live in **Authentik flows**; the platform never re-implements auth |
| SEC-C2 | Restricted = always MFA | a restricted-tier app is **never** reachable without MFA; bound at provision + drift-corrected |
| SEC-C3 | Admin MFA mandatory | no admin without enrolled MFA (SEC-C3 is a security-gate blocker) |
| SEC-C4 | Step-up freshness | a PIM step-up accepts only a **fresh** MFA (bounded `auth_time`/`acr`); stale → fail-closed |
| SEC-C5 | Tier change governed | a tier change is audited and re-binds the policy atomically (no silent downgrade) |
| AVL-C1 | Binding reliability | a provisioned restricted app has its MFA policy bound within the provision/reconcile cycle |
| AUD-C1 | Policy auditability | the applied policy per app is immutable-logged + exportable (DORA/ISO evidence) |

## 7. Compliance

- **DORA / ISO 27001** — strong authentication (MFA) enforced on sensitive applications + mandatory admin
  MFA + conditional session controls → closes the "password-only access to restricted apps" finding and is
  direct **access-control / identity-protection** evidence.
- **RNCP** — demonstrates architectural judgment: the context/risk layer is **orchestrated over the IdP**,
  not rebuilt — the platform stays the governance/binding authority with a single enforcement point (ADR-001/019).

## 8. Technology (reuse-first)

**No new stack.** Reuses the existing `Application.tier` model, the Authentik API client
(`authentik.client.ts`) extended with **PolicyBinding** operations, the provisioning + reconcile paths
(`sync.service`), the append-only audit, and Authentik's **native** flows / MFA stages / policies. The
tier→policy mapping is **configuration**; the only new code is the thin tier→binding layer + the binding
reconcile + the PIM step-up verification.

## 9. Success metrics

A restricted-tier app enforces MFA at login (verified live); an internal app requires an authenticated
session; an admin without MFA is blocked/flagged; a privileged activation requiring MFA cannot open without a
fresh step-up; an app whose policy binding is removed out-of-band is re-bound by reconcile + alerted; a tier
change re-binds + audits; the applied policy per app appears in the audit export.

## 10. Dependencies

Authentik (flows, MFA stages, policies, **PolicyBinding** API + enforcement) · the `Application.tier` model
(exists) · the provisioning + reconcile paths (`sync.service`) · **ADR-018 / IGA-07 PIM** (the step-up tie-in
completes FR-PIM-5) · the append-only audit + who-has-what · [ADR-019](../02-architecture/adr/000-index.md#adr-019).
