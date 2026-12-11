# Architecture — Segregation of Duties (SoD) + Access Audit (IGA-05)

> **BMAD/SA artefact.** How the SoD conflict engine fits the custom platform: a **rule catalog** of toxic role
> pairs, checked **fail-closed inside the existing dual-approval grant** (before anything reaches Authentik),
> a **scheduled scan** for standing violations, and a **four-eyes, time-boxed exception** path — all reusing
> the ADR-007 four-eyes, the ADR-014 sweep, and the who-has-what + audit. Elaborates
> [PRD](../01-product/iga-05-sod-prd.md) + [ADR-021](./adr/000-index.md#adr-021). **Status: DRAFT.**

## 1. Where SoD sits (the division of labour)

```
request → approve (leg 1) → approve (leg 2) ──both-approved──► workflow.decide
                                                                   │
                                                 SoD check (prospective conflict vs held roles)
                                                     │                         │
                                   conflict + no in-force exception       no conflict / covered
                                                     │                         │
                                             BLOCK (fail-closed,         grant() + sync.provision (as today)
                                             nothing provisioned)
   ─ scheduled scan (reconcile cadence) over active assignments → standing violations → report + alert ─
```

- **The platform owns** the SoD rules, the conflict decision at grant, the exception lifecycle, the scan, and
  the evidence. The check is a **governance gate inside the grant**, not an Authentik concern.
- **Authentik is untouched** — SoD is enforced **before** provisioning; a blocked grant simply never becomes a
  group membership. (SoD is orthogonal to the IGA-08 login-time Conditional Access.)

## 2. Conflict/exception state machine

```mermaid
stateDiagram-v2
    [*] --> Approved: dual approval complete (ADR-007)
    Approved --> Provisioned: no SoD conflict -> grant + sync (as today)
    Approved --> SoDBlocked: conflict with a held role, no in-force exception
    SoDBlocked --> Provisioned: a four-eyes, time-boxed EXCEPTION is approved -> grant resumes
    SoDBlocked --> Cancelled: exception denied / request withdrawn
    Provisioned --> Violation: a later grant/out-of-band add creates a held conflicting pair (scan)
    Violation --> Provisioned: a governed revoke of one side, or an exception, clears it
```

**Invariants.** A conflicting grant is **never** provisioned without an **in-force exception** (SEC-SOD1);
exceptions are **time-boxed** and expire via the ADR-014 sweep (SEC-SOD3); the scan **detects + reports**, it
never auto-revokes (removing the wrong side is worse than a flagged, owned violation).

## 3. Data model delta (additive migrations)

### `sod_rule` (new entity) — the toxic-combination catalog
| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | — |
| `role_a_id` / `role_b_id` | fk role | the conflicting pair (stored normalised, `a_id < b_id`, unordered) |
| `severity` | enum | `low` / `medium` / `high` |
| `rationale` | text | why the pair is toxic (audit/evidence) |
| `active` | bool | a rule can be retired without deletion (history preserved) |

Unique on `(role_a_id, role_b_id)`; normalise the pair at write so `A⊗B` == `B⊗A`.

### `sod_exception` (new entity) — a governed override
| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | — |
| `user_id` | matricule | who the exception is for |
| `rule_id` | fk sod_rule | the pair it covers |
| `justification` | text | **mandatory** |
| `status` | enum | `pending` / `active` / `expired` / `denied` |
| `approved_by` | matricule, nullable | four-eyes approver (≠ requester) |
| `expires_at` | timestamptz | **mandatory** hard expiry (time-boxed) |

An exception is "in force" iff `status = active AND expires_at > now()`.

> `assignment` is **unchanged** — SoD reads the existing active assignments; it adds no column there.

## 4. Key flows

1. **Define a rule** — an admin creates `roleA ⊗ roleB` (severity, rationale); the pair is normalised + audited.
2. **Check at grant** — `workflow.decide`, on **both-approved**, before `grant()/sync.provision`: load the
   user's active roles + the active rules; if the new role forms a pair with a held role **and** no in-force
   exception covers it → **do not provision**; mark the request **SoD-blocked** + audit the conflict (T22).
3. **Exception** — the requester (or an admin) files an exception (justification + requested window); it is
   approved via `resolveApprovers` (ADR-007 four-eyes, **no self-approval**, T23); on approval, the blocked
   grant **resumes** (provisions) and the exception is time-boxed.
4. **Expiry** — the **ADR-014 scheduled sweep** gains a query `sod_exception active AND expires_at < now()` →
   mark `expired` (DRY — one expiry mechanism). An expired exception re-exposes the pair to the scan.
5. **Standing scan** — a **scheduled** pass (reconcile cadence) builds each user's active-role set, intersects
   it with the rule catalog, and flags any held pair **without** an in-force exception as a **violation** →
   report + alert (T25). Never auto-revokes.
6. **Evidence** — the who-has-what views + the audit export surface per-user SoD status (violations, held
   exceptions, expiry); rule/exception/violation events are append-only audit rows.

## 5. Reuse map (why this is Path B, not greenfield)

| SoD need | Reused building block |
|---|---|
| Block a conflicting grant | the existing **`workflow.decide` both-approved** path (check before `sync.provision`) |
| Approve an exception | **ADR-007 four-eyes** `resolveApprovers` (no self-approval) |
| Expire an exception | **ADR-014 leaver sweep** (extend its query; shared expiry) |
| Detect standing violations | the existing **reconcile/scan** pattern (@Cron) over active assignments |
| Evidence | the existing **who-has-what** (`access.service.matrix`) + **append-only audit** + export |

## 6. Security (threat model additions — continues IGA-08's T17–T21)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T22 | Elevation | accumulate a toxic role combination | SoD check at grant blocks it fail-closed (SEC-SOD1) |
| T23 | Elevation | self-approve a SoD exception | reuse four-eyes — requester ≠ approver (SEC-SOD2) |
| T24 | Elevation | an unbounded / forgotten exception | exceptions are time-boxed + recertified; sweep expires them (SEC-SOD3) |
| T25 | Tampering | conflict introduced out-of-band / pre-existing | the standing scan flags + alerts (SEC-SOD4, FR-SOD-5) |
| T26 | Tampering | disable a rule to sneak a grant through | rule changes are audited (AUD-SOD1); retire ≠ delete (history kept) |

## 7. Operational

- **Scan cadence** = the reconcile cadence (hourly); a fresh grant is checked **synchronously** at decide, so
  the scan is the backstop for out-of-band/legacy conflicts, not the primary gate.
- **Rule authoring** is an admin action in the catalog; start with the high-value finance/procurement pairs
  (create-supplier ⊗ approve-payment; request-access ⊗ approve-access) and grow the catalog.
- **Prod gate** — Path B/C: full L0–L4 + the **live QA gate** (define a rule → a conflicting grant is blocked →
  an exception unblocks it → it expires → the scan flags a standing pair, on the deployed dev) before promotion;
  T22–T26 are security-gate blockers.
