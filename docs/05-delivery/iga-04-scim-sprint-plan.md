# Sprint Plan — SCIM Provisioning to Business Apps (IGA-04)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-04 into implementable stories with ACs +
> the readiness verdict. **Path B** (extends the platform; no new stack). Elaborates
> [PRD](../01-product/iga-04-scim-prd.md) +
> [Architecture](../02-architecture/iga-04-scim-architecture.md) +
> [ADR-023](../02-architecture/adr/000-index.md#adr-023). **Status: DRAFT for review.**

## Sprint goal

**A user's first active assignment to a SCIM-enabled business app automatically creates their account on that
app over SCIM 2.0; losing their last access to it deactivates the account — idempotently, fail-safe (a failed
push keeps the grant), with a scheduled reconcile that heals out-of-band drift**, and every push in the audit
export. Opt-in per app (base URL + secret token); apps with no SCIM endpoint are unchanged (Authentik-only).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S055 — SCIM connector model (app fields + link state)  · [IGA-04 / core] · P2 · 5
- **AC** ✓ additive migration: `application.scim_enabled` (bool, default false) + `application.scim_base_url` (nullable); a new **`scim_link`** entity (application, user, external_id, status `active`/`deprovisioned`/`error`, last_synced_at, last_error), unique `(application, user)`, indexed on status; ✓ config resolves a per-app bearer token (`SCIM_<SLUG>_TOKEN`, default `SCIM_TOKEN`) — **not** a DB column (SEC-SC3).
- **AC (fail)** ✗ migration inert on an empty catalog; ✗ a blank base URL / token → the app is *not* SCIM-enabled (Authentik-only, no regression).
- **DoD** the connector state foundation exists; an app is opt-in SCIM via a base URL + a secret token.

### S056 — SCIM 2.0 client (`ScimClient`)  · [IGA-04 / integration] · P2 · 5
- **AC** ✓ a `ScimClient` (mirror `AuthentikClient`: fetch + bearer + CA trust) with `findUserByUserName`, `createUser` (core schema `urn:ietf:params:scim:schemas:core:2.0:User`, `active:true`), `setActive(externalId, bool)`, `listActiveUsers`; ✓ `configured` flag (blank base/token → not configured); ✓ unit-tested against a mock SCIM 2.0 server (POST/PATCH/GET filter).
- **AC (fail)** ✗ a 4xx/5xx surfaces as a typed error (never a silent success); ✗ `findUserByUserName` returns null (not throw) when absent.
- **DoD** a standards-faithful SCIM 2.0 `/Users` client, provable against a mock server.

### S057 — Joiner fan-out (provision)  · [IGA-04 / workflow] · P2 · 5
- **AC** ✓ on `provision`, if `role.application.scim_enabled` and the user's active-assignment count to that app transitions **0 → ≥1**: create (or reactivate by `userName`) the remote user, store `externalId`, upsert the `scim_link` (`active`), audit `scim.provisioned`; ✓ **idempotent** (a second provision patches, never duplicates); ✓ **non-fatal** (a failure flags the link `error`, the Authentik grant and the governed assignment are untouched — SEC-SC2).
- **AC (fail)** ✗ a non-SCIM app skips SCIM entirely; ✗ a push failure does **not** roll back the grant (link `error` + message).
- **DoD** the first access to a SCIM app creates the remote account (verified live against the mock).

### S058 — Leaver fan-out (deprovision)  · [IGA-04 / workflow] · P2 · 3
- **AC** ✓ on `revoke` (manual / recertification auto-revoke / leaver), when the app-level active count drops to **0**: `setActive(externalId, false)`, mark the link `deprovisioned`, audit `scim.deprovisioned`; ✓ idempotent (already-deprovisioned → no-op); ✓ revoking one of two roles to the same app does **not** deprovision (count still ≥1 — SEC-SC1).
- **AC (fail)** ✗ no orphan: losing the last access deactivates the remote account; ✗ `active:false`, never a hard delete.
- **DoD** losing the last access to a SCIM app deactivates the remote account; a partial revoke keeps it.

### S059 — SCIM reconciliation (scheduled drift heal)  · [IGA-04 / integration] · P2 · 5
- **AC** ✓ a scheduled job (reuse the ADR-014 `iam-reconcile` sweep) per SCIM app computes **expected** (≥1 active assignment) vs **remote** (`listActiveUsers`) → create missing, deactivate extra (that we govern), refresh links, alert on non-zero drift; ✓ re-applies `error` links; ✓ idempotent; ✓ config-gated (unconfigured app skipped).
- **AC (fail)** ✗ a hand-created remote account on a governed app with no active assignment is deactivated + alerted (T34); ✗ a clean state heals nothing.
- **DoD** out-of-band drift is detected and healed by the reconcile (verified live: hand-edit the mock, run reconcile, it converges).

### S060 — Admin connector UI + provisioning evidence  · [IGA-04 / ui] · P2 · 5
- **AC** ✓ per-app SCIM connector config (enable + base URL) in the admin catalog; ✓ a provisioning-status view (`scim_link` list: app, user, external id, status, last error) + CSV/JSON export; ✓ RGAA (gate axe).
- **AC (fail)** ✗ the connector config + status are admin-gated (`catalog:manage`); ✗ audit append-only.
- **DoD** an admin enables SCIM on an app and sees who is provisioned where + errors; an export shows the provisioning trail.

> **Later (not this epic):** SCIM **Groups**/entitlement push (remote groups mirroring roles); a SCIM
> **server** (inbound); non-SCIM connectors (bespoke REST/LDAP/CSV).

**Sprint total ≈ 28 pts.** Sequence: **S055 (model) → S056 (client) → S057 (joiner) → S058 (leaver) →
S059 (reconcile) → S060 (UI + evidence).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-04-scim-prd.md) — orphan accounts / manual last-mile is an ISO-27001 A.5.18 / DORA finding |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-SC-1..8, SEC-SC1/2/3, DORA/ISO/Solvency-II) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-04-scim-architecture.md) + [ADR-023](../02-architecture/adr/000-index.md#adr-023) |
| Threat model | ✅ T31–T35 (orphan, destructive-failure, token leak, out-of-band account, duplicate) = security-gate blockers |
| Stack decided | ✅ no new stack — SCIM 2.0 is HTTP+JSON (mirror `AuthentikClient`) + a link entity + the reconcile sweep |
| Reuse disciplined (Path B) | ✅ fan-out on the existing provision/revoke seams; reconcile reuses ADR-014; fail-safe reuses the `configured`/`markPending` discipline; deprovision is driven by the existing leaver/recert revoke |
| Testability without the cluster | ✅ SCIM is a standard → a **mock SCIM 2.0 server** is a faithful L2/L4 target (grant→create, revoke→deactivate, reconcile→heal) |
| Open (confirm at build start, not blockers) | ⚠️ (a) the remote **`userName`** key — matricule vs UPN/email (matching the app's identity); (b) **deactivate vs DELETE** on leaver (default deactivate, auditable; some apps only support DELETE); (c) first target app for the demo (a generic mock vs a real self-hosted app with a SCIM endpoint). |

**Verdict: PASS (Path B).** Design set complete, no new stack, every mechanism reuses an existing building
block (the provision/revoke seams, the reconcile sweep, the config-gated fail-safe, the audit) and runs
**alongside** the Authentik-group provisioning without touching it. SCIM being a standard makes it
live-verifiable against a mock server even with the cluster down. Open items are build-start policy choices,
not design blockers.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-023) + the open items at build start.
2. Author S055–S060 under `bmad/stories/iam/iga-04-scim/` (board #17 / epic IGA-04).
3. Build in sequence — **model → client → joiner → leaver → reconcile → UI/evidence** — with the T31–T35
   security-gate blockers cleared and the **live QA gate** (grant provisions → revoke deprovisions → failed
   push stays pending + reconcile heals → out-of-band drift healed, against the mock SCIM server on the
   deployed dev) passed before prod promotion.
