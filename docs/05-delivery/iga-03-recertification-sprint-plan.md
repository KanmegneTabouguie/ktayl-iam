# Sprint Plan — Access Recertification (IGA-03)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-03 into implementable stories with ACs +
> the readiness verdict. **Path B** (extends the platform; no new stack). Elaborates
> [PRD](../01-product/iga-03-recertification-prd.md) +
> [Architecture](../02-architecture/iga-03-recertification-architecture.md) +
> [ADR-022](../02-architecture/adr/000-index.md#adr-022). **Status: DRAFT for review.**

## Sprint goal

**Every active access is automatically re-reviewed once a year: the platform opens a review item when an
assignment reaches its yearly anniversary, routes it to the role owner who certifies (resets the clock) or
revokes, and auto-revokes on non-response past the grace window**, with every decision in the audit export. No
manual campaign launch. Interval + grace are config (365 d / 30 d defaults).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S050 — Recertification model (clock + review item)  · [IGA-03 / core] · P2 · 5
- **AC** ✓ additive migration: `assignment.last_certified_at` (nullable) + a new `recertification` entity (assignment, reviewer, due_at, status pending/certified/revoked/auto_revoked, decided_by/at), indexed on (status, due_at); ✓ config `RECERT_INTERVAL_DAYS` (365) + `RECERT_GRACE_DAYS` (30).
- **AC (fail)** ✗ migration inert where no assignment exists; ✗ `last_certified_at` null falls back to `granted_at` as the clock.
- **DoD** the data foundation exists; "due" = `now - coalesce(last_certified_at, granted_at) > interval`.

### S051 — Automatic scheduler (open due items)  · [IGA-03 / integration] · P2 · 5
- **AC** ✓ a scheduled job finds **due** active assignments with **no open item** → opens a `recertification` (reviewer = the role owner; fallback approver if unresolved) + audits `recertification.opened`; ✓ idempotent (no duplicate open items).
- **AC (fail)** ✗ a not-yet-due assignment gets no item; ✗ re-running opens nothing extra.
- **DoD** an assignment older than the interval automatically gets exactly one pending review item for its owner (verified live).

### S052 — Reviewer decision (certify / revoke, no self-review)  · [IGA-03 / workflow] · P2 · 5
- **AC** ✓ `POST /recertifications/:id/certify` → `last_certified_at = now`, item certified; ✓ `POST /recertifications/:id/revoke` → revoke the assignment (reuse S005), item revoked; ✓ both audited.
- **AC (fail)** ✗ **no self-review** — the reviewer ≠ the assignment holder (SEC-RC2); ✗ deciding an already-decided item → 409.
- **DoD** the role owner certifies (clock resets ~1y) or revokes (access removed); a holder cannot review their own.

### S053 — Auto-revoke on non-response  · [IGA-03 / integration] · P2 · 3
- **AC** ✓ a scheduled job finds `pending` items older than `RECERT_GRACE_DAYS` → **auto-revoke** the assignment (S005), item `auto_revoked`, alert (SEC-RC1, fail-safe).
- **AC (fail)** ✗ a within-grace pending item is untouched; ✗ idempotent (re-run revokes nothing extra).
- **DoD** a non-reviewed item is auto-revoked after the grace window (verified live).

### S054 — Reviewer UI + evidence export  · [IGA-03 / ui] · P2 · 5
- **AC** ✓ `/me/reviews` — the reviewer's pending items (holder, role, due) with Certify / Revoke; ✓ admin recertification evidence + CSV/JSON export (who certified/revoked what, when); ✓ RGAA (gate axe).
- **AC (fail)** ✗ the review actions are reviewer/admin-gated; ✗ audit append-only.
- **DoD** a reviewer clears their queue from the UI; an export shows the attestation trail.

> **Later (not this epic):** on-demand manual campaigns; event-driven micro-certification (re-review on role
> change — already covered by the mover lifecycle, ADR-014).

**Sprint total ≈ 23 pts.** Sequence: **S050 (model) → S051 (scheduler) → S052 (decision) → S053 (auto-revoke)
→ S054 (UI + evidence).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-03-recertification-prd.md) — access creep is an ISO-27001 A.5.18 / DORA finding |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-RC-1..7, SEC-RC1/2, DORA/ISO/Solvency-II) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-03-recertification-architecture.md) + [ADR-022](../02-architecture/adr/000-index.md#adr-022) |
| Threat model | ✅ T27–T30 (access creep, self-review, repudiation, ignored review) = security-gate blockers |
| Stack decided | ✅ no new stack — assignment clock + recertification entity + sweep/reconcile pattern + S005 revoke + role-owner resolution + audit |
| Reuse disciplined (Path B) | ✅ scheduler reuses the sweep; revoke reuses S005; reviewer reuses role owner; **service-account recert is the precedent** (generalised to human access) |
| Open (confirm at build start, not blockers) | ⚠️ (a) the **reviewer**: role owner (chosen) vs the holder's manager (both defensible — role owner needs no HR lookup); (b) auto-revoke vs **flag-only** on non-response (default auto-revoke, fail-safe; some orgs prefer escalate-then-revoke); (c) the grace default (30 d). |

**Verdict: PASS (Path B).** Design set complete, no new stack, every mechanism reuses an existing building
block (the sweep, S005 revoke, role owner, audit) and generalises the existing service-account recertification
to human access. Open items are build-start policy choices, not design blockers.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-022) + the open items at build start.
2. Author S050–S054 under `bmad/stories/iam/iga-03-recertification/` (board #17 / epic IGA-03).
3. Build in sequence — **model → scheduler → decision → auto-revoke → UI/evidence** — with the T27–T30
   security-gate blockers cleared and the **live QA gate** (due → item opened → certify resets clock → revoke
   removes access → non-review auto-revokes, on the deployed dev) passed before prod promotion.
