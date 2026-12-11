# PRD — Segregation of Duties (SoD) + Access Audit (IGA-05)

> **BMAD artefact — EPIC PRD.** The product contract for the Segregation-of-Duties conflict engine on the
> custom-built access-governance platform. Elaborates the epic **IGA-05** (board #17)
> + [ADR-021](../02-architecture/adr/000-index.md#adr-021). **Status: DRAFT for review.**

## 1. Problem & goal

The platform grants access through dual approval (ADR-007), but it has **no notion of *incompatible* access**:
nothing stops a user from accumulating a **toxic combination** of roles — e.g. *create a supplier* **and**
*approve a payment*, or *request access* **and** *approve access*. Unchecked role accumulation is the classic
**fraud / control-failure** gap and a direct **audit / DORA / ISO-27001 / Solvency-II** finding (segregation
of duties is a named control). Today a conflict can only be caught by a human eyeballing the who-has-what.

**Goal:** add a **Segregation-of-Duties conflict engine** — a catalog of **toxic role combinations**, enforced
**fail-closed at grant time** (a conflicting grant is not provisioned without a governed exception), a
**periodic scan** that surfaces standing violations that slipped in out-of-band, and a **time-boxed exception
workflow** (four-eyes, justified) for the legitimate cases — plus the **access-audit evidence** an auditor needs.

## 2. Core concept (rule → conflict → exception)

```
SoD rule: Role A ⊗ Role B  (toxic combination, severity, rationale)
   └── at grant: granting B to a holder of A = a CONFLICT
          ├── blocked (fail-closed) — not provisioned …
          └── … unless a governed SoD EXCEPTION covers the pair (four-eyes, justified, time-boxed)
   └── standing scan: a user already holding A + B with no in-force exception = a VIOLATION → report + alert
```

- **SoD rule** — an admin-defined **toxic pair** of catalog roles (`roleA ⊗ roleB`) with a **severity** and a
  **rationale**. The rule catalog is the source of truth for "what must never be combined".
- **Conflict** — a *prospective* breach: a grant that **would** put a user over a rule.
- **Violation** — an *existing* breach: a user who **already holds** both sides of a rule with no exception.
- **Exception** — a governed, **time-boxed, justified** override (four-eyes approved) that permits a specific
  user to hold a specific conflicting pair, recertified like any access.

## 3. In scope (epic)

| # | Capability |
|---|---|
| SoD rule model | admin-managed catalog of toxic role pairs (severity + rationale) |
| Detection at grant | the dual-approval grant checks SoD before provisioning (prospective conflict) |
| Fail-closed enforcement | a conflicting grant is **not** provisioned without an in-force exception |
| Exception workflow | request → four-eyes approval (no self-approval) → time-boxed, justified override |
| Standing-violation scan | a periodic scan over active assignments flags held conflicting pairs |
| Access-audit report | who-has-what enriched with SoD status (violations, exceptions, expiry) + export |
| Audit trail | every rule change / conflict-block / exception / violation is audit-logged |

## 4. Out of scope (this epic)

- **Entitlement-level** SoD (sub-role permissions) — the engine models conflicts at the **role** grain; a
  finer grain is a later refinement.
- **Cross-system internal** SoD (e.g. SAP-/ERPNext-internal duty conflicts) — only the roles **governed in
  the IAM catalog** are in scope.
- SoD as an **authentication** gate at Authentik — SoD is a **governance-layer** control (at grant + scan),
  not a login-time check (that is Conditional Access, IGA-08).
- Auto-**remediation** of a standing violation (auto-revoking one side) — this epic **detects + reports**; the
  revoke decision stays a governed human action (avoid auto-removing the wrong side).
- **Service-based access eligibility** (an app/role reserved for employees of a particular *service*/
  department) — this is a **separate least-privilege control**, NOT SoD: it governs *who may access at all*,
  not *incompatible duties*. The `identity.department` field (from ERPNext HR) exists to support it. Captured
  here deliberately so it isn't lost, but it belongs to the **role-model (IGA-02) refinement / a future
  control**, out of this epic (owner decision, 2026-12-11).

## 5. Functional requirements

- **FR-SOD-1** An admin defines a **SoD rule**: an unordered **pair of catalog roles** (`roleA ⊗ roleB`), a
  **severity** (`low|medium|high`), a **rationale**, and an `active` flag. Rules are listed + auditable.
- **FR-SOD-2** On a grant reaching **both-approved** (ADR-007), the platform **detects** whether provisioning
  the role would create a conflict with a role the user **already holds** (an active assignment).
- **FR-SOD-3** A conflicting grant is **fail-closed**: it is **not** provisioned unless an **in-force SoD
  exception** covers that user + that rule. The request is surfaced as **SoD-blocked** with the conflicting rule.
- **FR-SOD-4** A **SoD exception** is requested with a **mandatory justification** and approved via the
  **four-eyes** resolver (ADR-007 — requester ≠ approver, **no self-approval**); it is **time-boxed** (hard
  expiry) and **recertified** like any access. An approved, in-force exception unblocks the grant.
- **FR-SOD-5** A **scheduled scan** over active assignments flags every **standing violation** (a user holding
  both sides of an active rule with **no** in-force exception) → report + alert.
- **FR-SOD-6** The **who-has-what** views + the audit **export** (CSV/JSON) surface the **SoD status** per user:
  the rules they breach, the exceptions they hold, and each exception's expiry.
- **FR-SOD-7** Every **rule change**, **conflict-block**, **exception** (grant/deny/expiry) and **violation**
  is written to the **append-only audit**.

## 6. Non-functional (security / control dominates)

| ID | NFR | Target |
|---|---|---|
| SEC-SOD1 | Fail-closed | a conflicting grant is **never** provisioned without an in-force exception |
| SEC-SOD2 | No self-approval | an exception reuses server-side four-eyes (requester ≠ approver, ADR-007) |
| SEC-SOD3 | Bounded exception | every exception is **time-boxed** + justified; it auto-expires |
| SEC-SOD4 | Standing detection | a held conflicting pair with no exception is detected + alerted within the scan cycle |
| AUD-SOD1 | Full SoD trail | rule/conflict/exception/violation — immutable, exportable (DORA/ISO/Solvency-II evidence) |

## 7. Compliance

- **DORA / ISO 27001 / Solvency-II** — Segregation of Duties is a **named control**; a rule-driven engine with
  fail-closed enforcement + time-boxed exceptions + a standing-violation scan is strong, demonstrable evidence
  (closes the "uncontrolled role accumulation" finding).
- **RNCP** — a portfolio-grade governance capability built on the existing four-eyes + audit core; a very
  legible control story for the jury (fraud prevention by design).

## 8. Technology (reuse-first)

**No new stack.** Extends the `role`/`assignment` model with a **SoD rule** + **exception** entity, hooks the
check into the existing **dual-approval grant** (`workflow.decide` both-approved, before `sync.provision`),
reuses the **ADR-007 four-eyes** resolver for exception approval, the **ADR-014 scheduled sweep** for exception
expiry, the **reconcile/scan** pattern for standing violations, and the **who-has-what + append-only audit** for
evidence.

## 9. Success metrics

An admin defines a toxic pair; a grant that would breach it is **blocked** (not provisioned) and surfaced with
the rule; a four-eyes **exception** (justified, time-boxed) unblocks it and auto-expires; a user already holding
a conflicting pair is flagged by the **scan**; the who-has-what export shows each user's SoD status; every step
is in the audit.

## 10. Dependencies

The `role`/`assignment` model + the **dual-approval workflow** (ADR-007 four-eyes, the grant hook) · the
**ADR-014 scheduled sweep** (exception expiry) · the **who-has-what + audit** (evidence) ·
[ADR-021](../02-architecture/adr/000-index.md#adr-021).

## 11. Alignment with the industry SoD reference model (OpenIAM)

Benchmarked against the OpenIAM SoD reference, this epic maps 1:1 to the standard building blocks:
- **Three policy families** — **Financial** (`create-supplier ⊗ approve-payment`), **Operational**
  (`deploy ⊗ approve-change`), **Administrative** (`grant-access ⊗ certify-access`): the seed rule catalog.
- **Preventive control** — block / route at the access-request + approval workflow (FR-SOD-2/3).
- **Detective control** — continuous scan of all users/roles against active rules (FR-SOD-5).
- **Remediation workflow** — flag → notify → route for a **justified, approved** exception → audit (FR-SOD-4/7).
- The rule catalog **is** the **SoD matrix**; the time-boxed exception **is** the formal exception framework
  (both go *beyond* the reference article, which doesn't detail a matrix or exception framework).

**Two deliberate deltas vs the reference (documented choices, not gaps):**
1. **Granularity — role-level first.** The reference enforces across *roles, entitlements, or actions*; this
   epic enforces at the **role** grain (role-pair). Entitlement/action-level SoD is a later, finer refinement
   (§4) — the role grain covers the high-value Finance / Procurement / Admin cases; we descend finer when a
   single role becomes too coarse.
2. **Detect-and-report, not auto-remediate.** The reference allows *automated remediation*; this epic
   **detects + alerts + routes for a governed decision** and deliberately **does not auto-revoke** a standing
   violation — auto-removing the wrong side of a conflict is worse than a flagged, owned violation (T25). A
   human owns the remediation.
