# Architecture — PIM: Just-In-Time Privileged Access (IGA-07)

> **BMAD/SA artefact.** How PIM fits the custom platform: it adds an **eligible → active** layer on the
> existing `role`/`assignment` model and **reuses** the S005 Authentik sync (provision/revoke), the ADR-014
> scheduled-revocation sweep (expiry) and the ADR-007 four-eyes (optional approval). Authentik has **no
> native PIM** — the platform owns the JIT logic; Authentik only enforces the **temporary** membership.
> Elaborates [PRD](../01-product/iga-07-pim-prd.md) + [ADR-018](./adr/000-index.md#adr-018). **Status: DRAFT.**

## 1. Where PIM sits (the division of labour)

```
   Eligible user ──activate(reason, duration)──► ktayl-IAM (PIM) ──[approval? MFA?]──► provision group
        ▲                                              │                                   │
        │  sweep removes membership at expiry          │ writes a TEMPORARY membership      ▼
        └──────────────────────────────────────────── Authentik (enforces ONLY during window)
```

- **ktayl-IAM owns**: the eligibility, the activation window, the policy (max duration / approval / MFA),
  the audit. It *decides* and *schedules the expiry*.
- **Authentik enforces**: the group membership exists **only** during an active window (login is gated the
  same way as any governed group); it has no concept of "JIT" — the window is entirely the platform's.

## 2. Activation state machine

```mermaid
stateDiagram-v2
    [*] --> Eligible: admin assigns a privileged role (no standing access)
    Eligible --> Pending: user activates (reason + duration)
    Pending --> Eligible: approval denied / MFA failed / cancelled
    Pending --> Active: approved (+ step-up MFA) -> provision Authentik group
    Active --> Eligible: window expires (scheduled sweep) / user deactivates early
    Active --> Eligible: drift detected (standing membership reconciled away)
```

**Invariants.** A privileged role is **never** `active` without a bounded window; expiry returns to
**`eligible`** (eligibility persists — the user can re-activate), not `revoked`. Approval/MFA are
**fail-closed**: unresolved → stays `Pending`, nothing provisioned.

## 3. Data model delta (additive migrations)

### `role` — activation policy
| Column | Type | Meaning |
|---|---|---|
| `privileged` | bool (default false) | the role is JIT — never granted standing |
| `activation_max_hours` | int (e.g. 8) | the hard cap on an activation window |
| `activation_requires_approval` | bool | gate activation behind the four-eyes approver (ADR-007) |
| `activation_requires_mfa` | bool | require a fresh step-up MFA at activation (ADR-019) |

### `assignment` — eligibility
The `status` enum gains **`eligible`** (alongside `active` / `revoked`). An `eligible` assignment holds
**no** Authentik membership (it is the "may activate" record). Non-privileged roles are unaffected
(assigned `active` as today).

### `activation` (new entity) — the window
| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | — |
| `assignment_id` | fk | the eligible assignment being activated |
| `activated_by` | matricule | the user (= the eligible holder) |
| `reason` | text | **mandatory** |
| `started_at` / `expires_at` | timestamptz | the bounded window |
| `status` | enum | `pending` / `active` / `expired` / `cancelled` |
| `approved_by` | matricule, nullable | set if `requires_approval` |
| `step_up_verified` | bool | set if `requires_mfa` |

## 4. Key flows

1. **Mark privileged** — an admin flags a role *privileged/JIT* + sets its policy (`max_hours`,
   `requires_approval`, `requires_mfa`). Existing holders can be migrated `active → eligible` (revokes the
   standing membership; they re-activate on demand).
2. **Make eligible** — an admin assigns a user the privileged role as **`eligible`** → **no** Authentik
   membership (nothing provisioned).
3. **Activate** — the eligible user POSTs an activation (`reason`, `hours ≤ max`). The platform:
   - validates eligibility + `hours ≤ activation_max_hours` (server-side);
   - if `requires_approval` → opens an **approval** (reuse `resolveApprovers`, no self-approval) → waits;
   - if `requires_mfa` → requires a **fresh Authentik step-up** (ADR-019);
   - on cleared gates → **provision the Authentik group** (reuse the S005 sync) + set `expires_at`.
4. **Expiry** — the **scheduled sweep** (ADR-014's `processScheduledLeavers` infra) gains a query for
   `activation.status = active AND expires_at < now()` → **revoke the membership** (reuse the S005 revoke
   path), set the activation `expired`, assignment back to `eligible`. **DRY — one revocation path.**
5. **Early deactivation** — the user ends the window → immediate revoke (same path).
6. **Drift** — the **reconcile** loop finds a JIT role's Authentik group member with **no active
   activation** → removes it + alerts (a standing privilege that bypassed PIM).
7. **Audit** — every transition writes an append-only audit row; the who-has-what view shows *eligible vs
   active (with remaining time)*.

## 5. Reuse map (why this is Path B, not greenfield)

| PIM need | Reused building block |
|---|---|
| Provision / revoke the Authentik group | **S005 sync engine** (idempotent) |
| Window expiry (scheduled revocation) | **ADR-014 leaver sweep** (extend its query; shared `revokeAccess`) |
| Optional activation approval | **ADR-007 four-eyes** `resolveApprovers` (no self-approval) |
| Step-up MFA | **Authentik flow** (ADR-019 binding) — not re-implemented |
| Drift detection | the existing **reconcile** loop (FR-7) |
| Evidence | the existing **append-only audit** + who-has-what |

## 6. Security (threat model additions)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T12 | Elevation | activate longer than allowed | server caps at `activation_max_hours`; client value never trusted (SEC-P3) |
| T13 | Elevation | self-approve a high-risk activation | reuse SoD — requester ≠ approver (SEC-P2) |
| T14 | Repudiation | "I didn't elevate" | mandatory reason + immutable activation audit (AUD-P1) |
| T15 | Tampering | grant standing membership out-of-band (bypass PIM) | reconcile flags it as drift → removes + alerts (FR-PIM-8) |
| T16 | Elevation | expiry fails → window never closes | sweep is idempotent + alerts on backlog; reconcile is the backstop (AVL-P1) |

## 7. Operational

- **Expiry latency** = the sweep interval (minutes, not the daily leaver cadence — a privileged window of
  hours needs a **tighter** schedule; run the JIT branch more frequently than the leaver branch).
- **Prod gate** — Path B/C: full L0–L4 + the **live QA gate** (activate → enforced → expire → removed, on
  the deployed dev) before promotion; the T12–T16 mitigations are security-gate blockers.
