# Sprint Plan — PIM: Just-In-Time Privileged Access (IGA-07)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-07 (PIM) into implementable stories
> with ACs + the readiness verdict. **Path B** (extends the existing platform; no new stack). Elaborates
> [PRD](../01-product/iga-07-pim-prd.md) + [Architecture](../02-architecture/iga-07-pim-architecture.md) +
> [ADR-018](../02-architecture/adr/000-index.md#adr-018). **Status: DRAFT for review.**

## Sprint goal

**Mark a role privileged/JIT → a user is *eligible* (no standing access) → the user *activates* it for a
bounded window (reason, optional approval, optional step-up MFA) → the Authentik membership exists ONLY for
the window → it auto-expires via the scheduled sweep**, with a standing membership in a JIT role flagged as
drift and every activation in the audit trail. First JIT role = **`Platform Admins`** (removes standing admin).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S031 — Privileged-role model + eligibility  · [IGA-07 / core] · P2 · 5
The data foundation: a role can be JIT, and a user can be *eligible* (not active).
- **AC** ✓ additive migration: `role.privileged` + `activation_max_hours` + `activation_requires_approval` + `activation_requires_mfa`; ✓ `assignment.status` gains **`eligible`**; ✓ an `eligible` assignment provisions **no** Authentik membership.
- **AC (fail)** ✗ a non-privileged role is unaffected (still assigned `active`); ✗ migration is reversible + inert where no role is privileged.
- **DoD** a role can be flagged JIT with its policy; a user can be made `eligible` with zero standing access.

### S032 — Activation request + bounded window  · [IGA-07 / core] · P2 · 8
**The core PIM control.** An eligible user activates for a window.
- **AC** ✓ new `activation` entity (reason, started/expires, status); ✓ `POST /activations {roleId, reason, hours}` — validates **eligibility** + **`hours ≤ activation_max_hours`** server-side + **mandatory reason**; ✓ on success (no approval/MFA required) → **provision the Authentik group** (reuse S005) + set `expires_at`.
- **AC (fail)** ✗ a non-eligible user → **403**; ✗ `hours > max` → **422** (client value never trusted, SEC-P3); ✗ no reason → **422** (SEC-P4).
- **DoD** activate → login enforced during the window; the window is visible with remaining time.

### S033 — Optional activation approval + step-up MFA  · [IGA-07 / workflow] · P2 · 5
Gate high-risk roles.
- **AC** ✓ if `requires_approval` → open an approval via `resolveApprovers` (ADR-007), access provisioned **only after** approval; ✓ if `requires_mfa` → require a **fresh Authentik step-up** (ADR-019) before provisioning.
- **AC (fail)** ✗ **no self-approval** (requester ≠ approver, SEC-P2); ✗ **fail-closed** — approval pending or MFA unmet → stays `pending`, nothing provisioned (SEC-P5).
- **DoD** a role requiring approval cannot be activated without a distinct approver; MFA-gated role requires step-up.

### S034 — Auto-expiry via the scheduled sweep  · [IGA-07 / integration] · P2 · 5
Reuse ADR-014 — no new sentinel.
- **AC** ✓ the sweep gains a query `activation.status=active AND expires_at < now()` → **revoke the membership** (reuse the S005 revoke path) + mark `expired` + assignment back to `eligible`; ✓ a **tighter cadence** than the daily leaver branch (minutes); ✓ **early deactivation** endpoint → immediate revoke.
- **AC (fail)** ✗ expiry is **idempotent** (re-run removes nothing extra); ✗ a failed revoke retries (no stuck window, AVL-P1).
- **DoD** a window opened for N minutes is gone at expiry (verified live); early-deactivate removes it immediately.

### S035 — JIT drift detection in reconcile  · [IGA-07 / integration] · P2 · 3
Close the out-of-band bypass.
- **AC** ✓ reconcile flags a member of a **JIT role's group with no active activation** as **drift** → removes it + alerts (T15, FR-PIM-8).
- **AC (fail)** ✗ it must **not** touch a member who holds an **active** activation (no false positive).
- **DoD** a hand-added standing membership in a JIT role is reconciled away + alerted.

### S036 — Activation UI  · [IGA-07 / ui] · P2 · 5
Make it usable.
- **AC** ✓ `/me` shows the user's **eligible** roles + an **Activate** action (reason + duration picker ≤ max); ✓ active windows with a **countdown** + a **Deactivate** button; ✓ pending-approval state surfaced.
- **AC (fail)** ✗ the duration picker **caps** at `activation_max_hours`; ✗ RGAA (gate axe, as the rest of the UI).
- **DoD** an eligible user self-activates from the UI and sees the window count down.

### S037 — Activation audit + who-has-what evidence  · [IGA-07 / core] · P2 · 3
The evidence layer.
- **AC** ✓ immutable audit of every **activation / approval / expiry / deactivation** (who / role / reason / duration / approver); ✓ who-has-what distinguishes **eligible vs active (with remaining time)**; ✓ CSV/JSON export includes activations.
- **AC (fail)** ✗ audit rows append-only (T14); ✗ activation evidence is admin/auditor-visible.
- **DoD** an audit export shows a full activation lifecycle; who-has-what shows eligible vs active.

> **Later (not this epic):** risk-based/adaptive activation (device/geo/anomaly) = **IGA-08 / ADR-019**; PIM
> for non-Authentik entitlements; session recording / credential vaulting (a PAM product — out of scope, ADR-006).

**Sprint total ≈ 34 pts.** Sequence: **S031 (model) → S032 (activation) → S033 (approval/MFA) → S034
(expiry) → S035 (drift) → S036 (UI) → S037 (evidence).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-07-pim-prd.md) — standing admin is the largest residual risk + a DORA finding |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-PIM-1..9, SEC-P1..P5, DORA/ISO) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-07-pim-architecture.md) + [ADR-018](../02-architecture/adr/000-index.md#adr-018) (refined) |
| Threat model (grants privilege → highest value) | ✅ T12–T16 (over-long window, self-approve, repudiation, out-of-band grant, expiry failure) = security-gate blockers |
| Stack decided | ✅ no new stack — extends role/assignment + S005 sync + ADR-014 sweep + ADR-007 four-eyes |
| Reuse disciplined (Path B) | ✅ expiry reuses the leaver sweep (DRY); approval reuses four-eyes; MFA is an Authentik flow (not re-implemented) |
| Open (confirm at build start, not blockers) | ⚠️ (a) the sweep cadence for JIT windows (minutes vs the daily leaver run); (b) the Authentik **step-up MFA** flow exists/is bindable (depends on ADR-019 / IGA-08 — S033 can ship approval-only first, MFA behind a flag) |

**Verdict: PASS (Path B).** Design set complete, no new stack, every mechanism reuses an existing building
block. The two open items are an ops tuning (sweep cadence) and a soft dependency on the ADR-019 step-up flow
(S033 degrades to approval-only until it lands) — neither a design blocker.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-018 refinement) + the open items at build start.
2. Author S031–S037 under `bmad/stories/iam/iga-07-pim/` (board #17 / issue #3).
3. Build in sequence — **model → activation → approval/MFA → expiry → drift → UI → evidence** — with the
   T12–T16 security-gate blockers cleared and the **live QA gate** (activate → enforced → expire → removed on
   the deployed dev) passed before prod promotion.
