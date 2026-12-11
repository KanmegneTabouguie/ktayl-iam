# Sprint Plan — Conditional Access / Risk-Based Authentication (IGA-08)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-08 (Conditional Access) into
> implementable stories with ACs + the readiness verdict. **Path B** (extends the existing platform; no new
> stack — orchestration over Authentik). Elaborates
> [PRD](../01-product/iga-08-conditional-access-prd.md) +
> [Architecture](../02-architecture/iga-08-conditional-access-architecture.md) +
> [ADR-019](../02-architecture/adr/000-index.md#adr-019). **Status: DRAFT for review.**

## Sprint goal

**An application's `tier` drives its authentication strength: provisioning a restricted app binds an
MFA-required Authentik policy → login is MFA-gated; internal requires a session; admins must have MFA;
a privileged/JIT activation flagged `requires_mfa` requires a fresh step-up — all enforced by Authentik,
bound + governed + audited by the platform**, with binding drift reconciled and the applied policy per app in
the audit export. First restricted-tier bind = **Vault / ArgoCD / Kargo** (the highest-sensitivity apps).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S038 — Tier→policy mapping + Authentik PolicyBinding client  · [IGA-08 / core] · P2 · 5
The foundation: resolve a tier to an Authentik policy, and be able to bind/read/unbind it.
- **AC** ✓ a config-driven **tier→policy mapping** (`restricted` → MFA flow + stricter session, `internal` → baseline, `public` → none); ✓ `authentik.client` gains **PolicyBinding** ops (create / read / delete on an Authentik application); ✓ additive migration: `application.authentik_policy_ref` (nullable).
- **AC (fail)** ✗ an unknown/blank mapping is **fail-safe** (a `restricted` app with no resolvable MFA policy is an error, not a silent no-MFA); ✗ the migration is inert where no app is restricted.
- **DoD** given a tier, the platform can resolve + bind the correct Authentik policy to an application (unit + integration against the Authentik API).

### S039 — Bind at provision + binding-drift reconcile  · [IGA-08 / integration] · P2 · 5
Make the binding happen automatically and stay correct.
- **AC** ✓ provisioning an app's access **binds** the tier's policy (reuse `sync.service.provision`) + stores `authentik_policy_ref`, idempotently; ✓ the **reconcile** loop flags an app whose bound policy ≠ its tier's required policy (missing / weaker / wrong) → **re-binds + alerts**.
- **AC (fail)** ✗ reconcile **never relaxes** a binding (fail-safe toward stronger, T20); ✗ an already-correct binding is a no-op (no churn).
- **DoD** a restricted app comes out of provisioning MFA-bound; unbinding it out-of-band is re-bound by the next reconcile + alerted (verified live).

### S040 — Restricted-tier enforcement = MFA (authored Authentik flow)  · [IGA-08 / security] · P2 · 5
The actual control content (mostly Authentik config + the binding).
- **AC** ✓ an **MFA-required** Authentik flow (+ stricter session) authored (ak-shell, mirroring an existing flow) and referenced by the mapping; ✓ a **restricted**-tier app challenges **MFA at login**; ✓ `internal` requires an authenticated session; `public` adds no condition.
- **AC (fail)** ✗ a restricted app is **never** reachable with a password only (SEC-C2); ✗ no bespoke risk logic in the platform — all conditions live in the Authentik flow (SEC-C1).
- **DoD** logging into a restricted app triggers an MFA challenge; an internal app does not; verified live on Vault/ArgoCD.
- **Status: PREPARED — activation DEFERRED to go-live** (owner decision). Enabling MFA on the live Authentik
  changes every login + risks lockout, so it is the final pre-delivery flip, not a dev step. The dependency
  code (S038/S039) is built + merged; the activation recipe (author policy → wire `CA_RESTRICTED_POLICY` →
  bind → verify → rollback) is the ready-to-execute [go-live runbook](./iga-08-s040-mfa-go-live-runbook.md).

### S041 — Mandatory admin MFA enrollment + gap report  · [IGA-08 / security] · P2 · 3
Close the un-MFA'd admin hole.
- **AC** ✓ the **admin group** is bound to an Authentik **MFA-enrollment** flow; ✓ the platform surfaces any admin **lacking enrolled MFA** to IT (read the user's MFA devices).
- **AC (fail)** ✗ an admin without MFA is blocked/flagged (SEC-C3, security-gate blocker); ✗ the check is read-only (never provisions a device on the user's behalf).
- **DoD** an admin without an enrolled factor is forced to enroll (or is surfaced as a gap); verified live.
- **Status: report BUILT** (`GET /conditional-access/admin-mfa-gaps`, @AdminOnly, read-only — active admins
  with no non-static factor); the **enrollment-flow binding** (the enforcement) is a **go-live step** bundled
  with the MFA activation ([runbook S040](./iga-08-s040-mfa-go-live-runbook.md)), since it changes admin login.

### S042 — PIM step-up MFA verification (completes ADR-018)  · [IGA-08 / integration] · P2 · 5
The tie-in that finishes IGA-07's placeholder.
- **AC** ✓ `verifyStepUp` verifies a **fresh** Authentik authentication (`auth_time` within a short bound / required `acr`) before setting `step_up_verified`; ✓ a `requires_mfa` activation opens **only** after a fresh step-up (reuse `maybeOpen`); ✓ freshness window is server-enforced + configurable.
- **AC (fail)** ✗ a **stale** session is rejected as a step-up (SEC-C4, T19); ✗ **fail-closed** — no fresh step-up → stays `pending`, nothing provisioned (SEC-P5).
- **DoD** a privileged role requiring MFA cannot be activated without a fresh step-up; the IGA-07 `requiresMfa` path is live end-to-end (verified).

### S043 — Tier-change governance + conditional-access evidence  · [IGA-08 / core] · P2 · 3
Governance + the auditor view.
- **AC** ✓ changing an app's `tier` **re-binds** its policy atomically + **audits** (who / old / new, T21); ✓ the **applied policy per app** is surfaced in who-has-what / catalog; ✓ CSV/JSON export includes each app's enforced policy + every bind / re-bind / tier-change.
- **AC (fail)** ✗ no **silent** tier downgrade (every change audited + re-bound, SEC-C5); ✗ policy evidence is admin/auditor-visible; audit rows append-only.
- **DoD** an audit export shows which apps enforce MFA; a tier change is logged + re-binds; who-has-what shows the applied policy.

> **Later (not this epic):** adaptive/risk-based conditions beyond MFA+session+geo (impossible-travel,
> anomaly scoring) = authored in Authentik as the flows mature; **device-posture / MDM** conditions stay
> **out of scope** while ktayl is BYOD with no managed endpoints (`project-governance.md`).

**Sprint total ≈ 26 pts.** Sequence: **S038 (mapping + client) → S039 (bind + drift) → S040 (restricted =
MFA) → S041 (admin MFA) → S042 (PIM step-up) → S043 (tier-change + evidence).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-08-conditional-access-prd.md) — static access / no enforced MFA is the biggest reference-model gap + a DORA finding |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-CA-1..8, SEC-C1..C5, DORA/ISO) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-08-conditional-access-architecture.md) + [ADR-019](../02-architecture/adr/000-index.md#adr-019) (refined) |
| Threat model (the authentication gate → high value) | ✅ T17–T21 (password-only restricted, un-MFA'd admin, stale step-up, policy-binding tamper, tier downgrade) = security-gate blockers |
| Stack decided | ✅ no new stack — `Application.tier` + Authentik client (PolicyBinding) + provision/reconcile + Authentik native flows |
| Reuse disciplined (Path B) | ✅ tier exists; binding reuses provisioning; drift reuses reconcile; MFA/session/geo are Authentik flows (not re-implemented, ADR-019) |
| Open (confirm at build start, not blockers) | ⚠️ (a) the **Authentik PolicyBinding API shape** for binding a policy to an application (confirm via ak-shell against a sample app before S038); (b) the **step-up freshness signal** Authentik exposes (`auth_time` in the ID token vs an `acr`/`amr` claim) — pick the one the OIDC strategy already receives (S042); (c) whether the MFA-enrollment flow should **block** login or **nag** for admins (SEC-C3 — default block). |

**Verdict: PASS (Path B).** Design set complete, no new stack, every mechanism reuses an existing building
block (tier model, Authentik client, provision/reconcile paths) and keeps enforcement single in Authentik.
The open items are integration specifics (the Authentik PolicyBinding/claim shapes) confirmed at build start,
not design blockers.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-019 refinement) + the open items at build start.
2. Author S038–S043 under `bmad/stories/iam/iga-08-conditional-access/` (board #17 / epic IGA-08).
3. Build in sequence — **mapping/client → bind+drift → restricted=MFA → admin MFA → PIM step-up → tier-change/
   evidence** — with the T17–T21 security-gate blockers cleared and the **live QA gate** (restricted app
   challenges MFA; admin without MFA blocked; PIM step-up required; drift re-bound on the deployed dev) passed
   before prod promotion.
