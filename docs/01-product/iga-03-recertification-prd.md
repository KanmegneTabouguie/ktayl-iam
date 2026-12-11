# PRD — Access Recertification (IGA-03)

> **BMAD artefact — EPIC PRD.** The product contract for periodic access recertification on the custom-built
> access-governance platform. Elaborates the epic **IGA-03** (board #17)
> + [ADR-022](../02-architecture/adr/000-index.md#adr-022). **Status: DRAFT for review.**

## 1. Problem & goal

Access is granted through dual approval (ADR-007) and removed on leave (ADR-014), but **nothing re-checks that
a still-held access is still appropriate**. Over time users accumulate access that is no longer justified
(role changes, project ends) — "access creep", the classic **audit / DORA / ISO-27001 (A.5.18) / Solvency-II**
finding. There is no periodic attestation that *this person still needs this role*.

**Goal:** add **automatic, annual access recertification**. Every active assignment is **re-reviewed once a
year**: the platform **automatically** opens a review item when an access reaches its yearly anniversary, routes
it to a **reviewer** who **certifies** (confirms, resetting the clock) or **revokes** it, and **auto-revokes on
non-response** after a grace window. Every decision is audit evidence.

## 2. Core concept (rolling annual review)

```
Assignment (active)  ──granted/last-certified + interval (≈365 d)──►  DUE for recertification
   └── the scheduler automatically opens a REVIEW ITEM, routed to the reviewer (role owner)
          ├── Certify  → reset last_certified_at (next review in ~1 year)
          ├── Revoke   → revoke the assignment (reuse the S005 revoke path)
          └── No response within the grace window → AUTO-REVOKE (fail-safe) + alert
```

- **Automatic + annual:** reviews are **not** manually launched campaigns; the platform opens them **on a
  rolling basis** as each access reaches its yearly anniversary (interval configurable, default 365 days).
- **Review item:** one review task per due assignment (assignment, reviewer, due date, status).
- **Certify:** the reviewer attests the access is still needed → `last_certified_at = now` (clock resets).
- **Revoke:** the reviewer judges it no longer needed → the assignment is revoked.
- **Non-response:** fail-safe — an un-reviewed item past its grace window is **auto-revoked** (least-privilege
  by default) and alerted.

## 3. In scope (epic)

| # | Capability |
|---|---|
| Recertification clock | each active assignment tracks `last_certified_at`; due = older than the interval |
| Automatic scheduler | a scheduled job opens a review item for each due assignment (rolling, annual) |
| Reviewer decision | certify (reset the clock) or revoke (remove the access); no self-review |
| Auto-revoke on non-response | an un-reviewed item past the grace window is auto-revoked + alerted |
| Reviewer UI | a reviewer sees their pending review items and decides each |
| Evidence export | who certified / revoked what, when — exportable (DORA / ISO-27001 A.5.18) |

## 4. Out of scope (this epic)

- **Manual, big-bang campaigns** (launch a one-off review of everything on demand) — the model is **rolling +
  automatic**; an on-demand campaign could be a later addition, not the core.
- **Micro-certification / event-driven reviews** (re-review immediately on a role change) — the mover/leaver
  lifecycle (ADR-014) already handles role changes; this epic is the *periodic* control.
- **Recertifying non-assignment access** (e.g. standing Authentik memberships with no governed assignment) —
  those are surfaced by the reconcile drift control, not recertified here.

## 5. Functional requirements

- **FR-RC-1** Each **active assignment** carries a `last_certified_at` (defaulting to its grant date). It is
  **due** when `now - last_certified_at > RECERT_INTERVAL_DAYS` (default 365).
- **FR-RC-2** A **scheduled job** automatically opens a **review item** for each due assignment with **no open
  item**, routed to the **reviewer** (the role owner; fallback approver if unresolved). Idempotent (no
  duplicate open items).
- **FR-RC-3** The reviewer can **certify** a pending item → `last_certified_at = now`, item `certified` (next
  review in ~1 year).
- **FR-RC-4** The reviewer can **revoke** a pending item → the assignment is revoked (reuse the S005 revoke
  path), item `revoked`.
- **FR-RC-5** **No self-review:** the reviewer must not be the assignment holder (SoD-style).
- **FR-RC-6** A pending item **past its grace window** (`RECERT_GRACE_DAYS`) with no decision is
  **auto-revoked** (fail-safe, least-privilege) + alerted, item `auto_revoked`.
- **FR-RC-7** Every open / certify / revoke / auto-revoke is **audit-logged** (who, assignment, when, outcome)
  and exportable.

## 6. Non-functional (control / audit dominates)

| ID | NFR | Target |
|---|---|---|
| SEC-RC1 | Fail-safe default | a non-reviewed access is **revoked**, not silently kept, past the grace window |
| SEC-RC2 | No self-review | a reviewer never certifies their own access (SoD-style) |
| AVL-RC1 | Automatic cadence | a due access gets a review item within the scheduler cycle (no manual trigger needed) |
| AUD-RC1 | Full attestation trail | who certified/revoked what, when — immutable + exportable (ISO-27001 A.5.18) |

## 7. Compliance

- **DORA / ISO 27001 (A.5.18 access review) / Solvency-II** — periodic access review is a **named control**;
  automatic annual recertification with fail-safe auto-revoke + an attestation trail is strong, demonstrable
  evidence (closes the access-creep finding).
- **RNCP** — a portfolio-grade governance capability built on the existing assignment + revoke + audit core.

## 8. Technology (reuse-first)

**No new stack.** Adds a `last_certified_at` to the assignment + a **`recertification`** review-item entity,
a **scheduled job** (the sweep/reconcile pattern) to open due items + auto-revoke on non-response, reuses the
**S005 revoke path** (revoke), the **role owner** resolution (reviewer), and the **append-only audit** +
who-has-what (evidence). Interval + grace are **config** (`RECERT_INTERVAL_DAYS` / `RECERT_GRACE_DAYS`).

## 9. Success metrics

An active assignment older than the interval automatically gets a review item for its role owner; the reviewer
certifies (clock resets ~1 year) or revokes (access removed); a non-reviewed item auto-revokes after the grace
window; every decision is in the audit export. No manual campaign launch required.

## 10. Dependencies

The `assignment` model + the **S005 revoke path** · the **role owner** resolution (reviewer) · the
**ADR-014 scheduled-job** pattern · the **append-only audit** + who-has-what ·
[ADR-022](../02-architecture/adr/000-index.md#adr-022).
