# Sprint Plan — Segregation of Duties (SoD) + Access Audit (IGA-05)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-05 (SoD) into implementable stories with
> ACs + the readiness verdict. **Path B** (extends the existing platform; no new stack). Elaborates
> [PRD](../01-product/iga-05-sod-prd.md) + [Architecture](../02-architecture/iga-05-sod-architecture.md) +
> [ADR-021](../02-architecture/adr/000-index.md#adr-021). **Status: DRAFT for review.**

## Sprint goal

**Define a toxic role combination → a dual-approved grant that would breach it is BLOCKED (fail-closed, not
provisioned) and surfaced with the rule → a four-eyes, time-boxed EXCEPTION (justified) unblocks it and
auto-expires → a scheduled scan flags users already holding a conflicting pair → the who-has-what export shows
every user's SoD status**, all audited. First rules = the high-value finance/procurement pairs
(create-supplier ⊗ approve-payment; request-access ⊗ approve-access). SoD is **role-pair** based; service-based
eligibility is a separate control (PRD §4).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S044 — SoD rule model (toxic-combination catalog)  · [IGA-05 / core] · P2 · 5
The data foundation: an admin-managed catalog of conflicting role pairs.
- **AC** ✓ new `sod_rule` entity (`role_a_id ⊗ role_b_id` **normalised** so A⊗B == B⊗A, `severity`, `rationale`, `active`) + migration; ✓ admin CRUD (`@AdminOnly`) + audited; ✓ unique on the normalised pair.
- **AC (fail)** ✗ a self-pair (A⊗A) is rejected; ✗ a duplicate pair (either order) is rejected (409); ✗ retire via `active=false` (never hard-delete — history kept, T26).
- **DoD** an admin defines/lists/retires toxic pairs; every change is in the audit.

### S045 — Conflict detection at grant (fail-closed)  · [IGA-05 / workflow] · P2 · 8
**The core SoD control.** The dual-approval grant checks SoD before provisioning.
- **AC** ✓ in `workflow.decide` on **both-approved**, before `grant()/sync.provision`: load the user's active roles + active rules; if the new role forms a pair with a held role **and** no in-force exception → **do not provision**; mark the request **SoD-blocked** + audit the conflicting rule (T22).
- **AC (fail)** ✗ fail-closed — a conflict with no in-force exception is **never** provisioned (SEC-SOD1); ✗ no conflict → the grant provisions exactly as today (no regression); ✗ the check reads **active** assignments only (eligible/revoked don't count).
- **DoD** a grant that would create a toxic pair is blocked + surfaced with the rule; a non-conflicting grant is unaffected.

### S046 — SoD exception workflow (four-eyes, time-boxed)  · [IGA-05 / workflow] · P2 · 5
Govern the legitimate overrides.
- **AC** ✓ new `sod_exception` entity (user, rule, **mandatory justification**, `expires_at`, status); ✓ request → approve via `resolveApprovers` (ADR-007 four-eyes); ✓ an approved, in-force exception **unblocks** the blocked grant (it provisions).
- **AC (fail)** ✗ **no self-approval** (requester ≠ approver, SEC-SOD2); ✗ **mandatory** justification + **mandatory** expiry (SEC-SOD3); ✗ an expired/denied exception does NOT unblock.
- **DoD** a blocked grant proceeds only after a distinct approver grants a justified, time-boxed exception.

### S047 — Exception expiry + standing-violation scan  · [IGA-05 / integration] · P2 · 5
Reuse the sweep; catch out-of-band conflicts.
- **AC** ✓ the **ADR-014 scheduled sweep** expires `sod_exception active AND expires_at < now()` (DRY — one expiry path); ✓ a **scheduled scan** (@Cron, reconcile cadence) intersects each user's active roles with the rule catalog → flags held pairs **without** an in-force exception as **violations** → report + alert (T25).
- **AC (fail)** ✗ the scan **never auto-revokes** (detect + report only); ✗ a pair covered by an in-force exception is **not** a violation (no false positive); ✗ scan is idempotent.
- **DoD** an exception auto-expires at its window; a hand-added conflicting pair is flagged by the next scan + alerted.

### S048 — Access-audit report + SoD evidence  · [IGA-05 / core] · P2 · 3
The evidence layer for the auditor.
- **AC** ✓ the who-has-what views + a SoD report endpoint surface per-user **SoD status** (rules breached, exceptions held + expiry); ✓ CSV/JSON export includes SoD violations + exceptions; ✓ every rule/conflict/exception/violation is in the audit export.
- **AC (fail)** ✗ SoD evidence is admin/auditor-visible (`@AdminOnly`); ✗ audit rows append-only (T26).
- **DoD** an export shows which users breach which rules + their exceptions; who-has-what shows SoD status.

### S049 — SoD UI (rules, violations, exceptions)  · [IGA-05 / ui] · P2 · 5
Make it usable.
- **AC** ✓ admin: manage rules (define/retire) + a **violations dashboard** (who breaches what, severity); ✓ the request/approval flow surfaces a **SoD-blocked** state + the exception request/approval; ✓ RGAA (gate axe, as the rest of the UI).
- **AC (fail)** ✗ the violations view is `@AdminOnly`; ✗ a blocked request clearly shows the conflicting rule + the exception path.
- **DoD** an admin manages rules + reviews violations from the UI; a requester sees why a grant is SoD-blocked.

> **Later (not this epic):** entitlement-level (sub-role) SoD; cross-system internal SoD; **service-based
> access eligibility** (app/role reserved for a department — a separate least-privilege control, PRD §4,
> IGA-02 refinement); auto-remediation of violations.

**Sprint total ≈ 31 pts.** Sequence: **S044 (rules) → S045 (detection) → S046 (exception) → S047 (expiry+scan)
→ S048 (evidence) → S049 (UI).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-05-sod-prd.md) — uncontrolled role accumulation is a fraud/audit (DORA/ISO/Solvency-II) finding |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-SOD-1..7, SEC-SOD1..4, DORA/ISO/Solvency-II) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-05-sod-architecture.md) + [ADR-021](../02-architecture/adr/000-index.md#adr-021) |
| Threat model | ✅ T22–T26 (toxic accumulation, self-approved exception, unbounded exception, out-of-band conflict, rule tampering) = security-gate blockers |
| Stack decided | ✅ no new stack — `sod_rule`/`sod_exception` + the dual-approval grant hook + ADR-007 four-eyes + ADR-014 sweep + who-has-what/audit |
| Reuse disciplined (Path B) | ✅ grant hook reuses `workflow.decide`; exception reuses four-eyes; expiry reuses the leaver sweep; scan reuses the reconcile pattern; evidence reuses who-has-what |
| Scope boundary confirmed | ✅ SoD = role-pair conflicts; **service-based eligibility is a separate control** (owner decision), noted out-of-scope |
| Open (confirm at build start, not blockers) | ⚠️ (a) the exact **request status** for SoD-blocked (new `sod_blocked` value vs a flag on `pending`); (b) whether a conflict **blocks** vs **flags-and-allows-with-mandatory-exception** at decide time (default: block, fail-closed); (c) seed the **initial rule catalog** (finance/procurement pairs). |

**Verdict: PASS (Path B).** Design set complete, no new stack, every mechanism reuses an existing building
block (grant path, four-eyes, sweep, reconcile, who-has-what). Open items are build-start specifics, not design
blockers.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-021) + the open items at build start.
2. Author S044–S049 under `bmad/stories/iam/iga-05-sod/` (board #17 / epic IGA-05).
3. Build in sequence — **rules → detection → exception → expiry+scan → evidence → UI** — with the T22–T26
   security-gate blockers cleared and the **live QA gate** (rule → blocked grant → exception unblocks → expiry
   → scan flags a standing pair, on the deployed dev) passed before prod promotion.
