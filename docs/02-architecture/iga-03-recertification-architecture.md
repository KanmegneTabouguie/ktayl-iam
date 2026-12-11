# Architecture — Access Recertification (IGA-03)

> **BMAD/SA artefact.** How automatic annual recertification fits the custom platform: a `last_certified_at`
> clock on each assignment + a **`recertification`** review-item entity, driven by a **scheduled job** (the
> ADR-014 sweep / reconcile pattern) that opens due items and auto-revokes on non-response, reusing the S005
> revoke path and the role-owner resolution. Elaborates [PRD](../01-product/iga-03-recertification-prd.md)
> + [ADR-022](./adr/000-index.md#adr-022). **Status: DRAFT.**

## 1. Where recertification sits (the division of labour)

```
   scheduled job (daily)                      reviewer (role owner)
        │ finds due assignments                     │ certify / revoke
        ▼ (now - last_certified_at > interval)      ▼
   open a REVIEW ITEM ──────────────────────► decision
        │ no open item yet (idempotent)             ├─ certify → last_certified_at = now (next in ~1y)
        │                                           └─ revoke  → S005 revoke path
        └─ item past grace + no decision ─► AUTO-REVOKE (fail-safe) + alert
```

- **The platform owns** the recertification clock, the automatic opening of review items, the decision, the
  fail-safe auto-revoke, and the evidence. It is a **governance cycle over the assignment model**, not an
  Authentik concern.
- **Authentik is untouched** except via the existing **S005 revoke** when an access is revoked (reused, not new).

## 2. Review-item state machine

```mermaid
stateDiagram-v2
    [*] --> Pending: scheduler opens an item for a due assignment
    Pending --> Certified: reviewer confirms -> last_certified_at = now (next review in ~1y)
    Pending --> Revoked: reviewer revokes -> assignment revoked (S005)
    Pending --> AutoRevoked: grace window elapsed, no decision -> fail-safe revoke + alert
```

**Invariants.** A non-reviewed access does **not** silently persist past the grace window — it is **revoked**
(SEC-RC1, least-privilege by default). A reviewer is **never** the assignment holder (SEC-RC2, no self-review).
The scheduler is **idempotent** (never opens a second open item for the same assignment).

## 3. Data model delta (additive migrations)

### `assignment` — the recertification clock
| Column | Type | Meaning |
|---|---|---|
| `last_certified_at` | timestamptz, nullable | the last time this access was certified; null → use `granted_at` as the clock start |

### `recertification` (new entity) — the review item
| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | — |
| `assignment_id` | fk assignment (ON DELETE CASCADE) | the access under review |
| `reviewer` | matricule | who must decide (the role owner) |
| `due_at` | timestamptz | when the review was opened / is due |
| `status` | enum | `pending` / `certified` / `revoked` / `auto_revoked` |
| `decided_by` | matricule, nullable | who decided |
| `decided_at` | timestamptz, nullable | when |

Indexed on `(status, due_at)` so the auto-revoke sweep finds overdue `pending` items cheaply.

## 4. Key flows

1. **Open (scheduled, daily)** — find active assignments where `now - coalesce(last_certified_at, granted_at) >
   RECERT_INTERVAL_DAYS` **and** with no `pending` item → open a `recertification` (reviewer = the role owner,
   fallback approver if unresolved); audit `recertification.opened`. Idempotent.
2. **Certify** — the reviewer confirms → `last_certified_at = now` on the assignment, item `certified`; the
   access is good for another ~year. Audit `recertification.certified`.
3. **Revoke** — the reviewer judges it no longer needed → revoke the assignment (reuse the S005 `revoke` path),
   item `revoked`. Audit `recertification.revoked`.
4. **No self-review** — the reviewer must differ from the assignment holder; a self-review is refused.
5. **Auto-revoke (scheduled)** — a `pending` item older than `RECERT_GRACE_DAYS` with no decision → revoke the
   assignment (S005), item `auto_revoked`, alert. Fail-safe (SEC-RC1).
6. **Evidence** — every transition is an append-only audit row; who-has-what can show each assignment's
   `last_certified_at`; export for the auditor.

## 5. Reuse map (why this is Path B, not greenfield)

| Recertification need | Reused building block |
|---|---|
| Open due items + auto-revoke on a schedule | the **ADR-014 sweep / reconcile** pattern (@Cron) |
| Revoke an access (reviewer or auto) | the **S005 revoke path** (idempotent) |
| Resolve the reviewer | the **role owner** (`role.owner`), fallback approver |
| Evidence | the existing **append-only audit** + who-has-what |
| Precedent | **service-account recertification** already exists (`lastRecertifiedAt` + `listDueForRecertification`) — this generalises it to human access |

## 6. Security (threat model additions)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T27 | Elevation | access creep (stale access never re-checked) | automatic annual recertification (FR-RC-1/2) |
| T28 | Elevation | reviewer rubber-stamps their own access | no self-review (SEC-RC2) |
| T29 | Repudiation | "nobody reviewed this" | every decision is an immutable audit row (AUD-RC1) |
| T30 | Elevation | a review is ignored → stale access persists | fail-safe auto-revoke past the grace window (SEC-RC1) |

## 7. Operational

- **Cadence** = a daily scheduled job (interval/grace in days); the clock is per-assignment (rolling
  anniversaries), so the load is spread, not a yearly big-bang.
- **Config** — `RECERT_INTERVAL_DAYS` (default 365) + `RECERT_GRACE_DAYS` (e.g. 30) are policy values in config.
- **Prod gate** — Path B/C: full L0–L4 + the **live QA gate** (a due assignment opens an item → certify resets
  the clock → revoke removes access → a non-reviewed item auto-revokes, on the deployed dev) before promotion;
  T27–T30 are security-gate blockers.
