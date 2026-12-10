# PRD — PIM: Just-In-Time Privileged Access (IGA-07)

> **BMAD artefact — EPIC PRD.** The product contract for Privileged Identity Management on the
> custom-built access-governance platform. Elaborates the epic [IGA-07](https://github.com/KanmegneTabouguie/ktayl-iam/issues/3)
> + [ADR-018](../02-architecture/adr/000-index.md#adr-018). **Status: DRAFT for review.**

## 1. Problem & goal

Privileged access is **standing** today: `ktayl-admin` is a sealed, audited break-glass group and the
workflow has a break-glass override, but **there is no time-boxed elevation** — a user granted a privileged
role holds it permanently. Standing admin is the **largest residual risk** in the access model and a direct
**audit / DORA finding** (least-privilege is not satisfied for privileged roles).

**Goal:** introduce an **eligible → active** model for privileged roles (the Entra-PIM pattern), built **on
top of Authentik** (which has no native PIM). A user is only ever *eligible* for a privileged role and must
**activate** it for a **bounded window**, with a reason, an optional approval and optional step-up MFA.
Activation grants the Authentik group membership; the window's expiry **auto-revokes** it.

## 2. Core concept (eligible vs active)

```
Role (privileged/JIT)
   └── Eligibility: User ↔ Role   ← the user MAY activate (no standing access, no Authentik membership)
          └── Activation: a bounded window [startedAt, expiresAt]  (reason, optional approval, optional MFA)
                 └── provisions the Authentik group membership  ← login enforces it ONLY during the window
                        └── expiry → the scheduled sweep removes the membership → back to Eligible
```

- **Privileged role** — a `role` flagged *privileged/JIT* with an **activation policy** (max duration,
  whether approval and/or step-up MFA are required).
- **Eligibility** — a user is assigned a privileged role as **eligible** (not active): it holds **no**
  Authentik membership and grants nothing until activated.
- **Activation** — an eligible user activates for a window (e.g. 1–8 h) with a **mandatory reason**; on
  success the platform provisions the Authentik group for the window.
- **Expiry** — the window closes automatically: the existing **scheduled-revocation sweep** (ADR-014)
  removes the Authentik membership and returns the user to *eligible*.

## 3. In scope (epic)

| # | Capability |
|---|---|
| Privileged-role model | flag a role *privileged/JIT* + its activation policy (max hours, approval?, MFA?) |
| Eligibility | assign a user a privileged role as **eligible** (no standing membership) |
| Activation | an eligible user activates for a bounded window with a mandatory reason |
| Optional activation approval | reuse the four-eyes approver resolution (ADR-007) for high-risk roles |
| Optional step-up MFA | require a fresh MFA at activation (via an Authentik flow — ADR-019) |
| Auto-expiry | the scheduled sweep (ADR-014) removes the membership when the window closes |
| JIT drift | standing membership in a JIT role group with no active activation = reported drift |
| Activation audit + evidence | who / when / why / duration; surfaced in who-has-what + export |

## 4. Out of scope (this epic)

- Risk-based / adaptive activation (device/geo/anomaly) — that is **Conditional Access (IGA-08 / ADR-019)**.
- PIM for **groups/entitlements other than Authentik-backed roles** (e.g. cloud-provider roles) — later.
- A separate PAM product (vaulted credentials, session recording) — contradicts the custom-build /
  self-hosted scale (ADR-006); revisit only if the need becomes real.

## 5. Functional requirements

- **FR-PIM-1** A role can be flagged **privileged/JIT** with an **activation policy**: `maxActivationHours`
  (cap), `requiresActivationApproval` (bool), `requiresStepUpMfa` (bool).
- **FR-PIM-2** A privileged role is assigned as **eligible** — the assignment holds **no** Authentik
  membership and provisions nothing (distinct from an `active` assignment).
- **FR-PIM-3** An **eligible** user can **activate** the role for a window `≤ maxActivationHours` with a
  **mandatory reason**. A non-eligible user cannot activate (403).
- **FR-PIM-4** If `requiresActivationApproval`, activation is gated by an **approval** (reuse the ADR-007
  approver resolution — the role owner / a PIM approver; **no self-approval**). Access is provisioned
  **only after** approval.
- **FR-PIM-5** If `requiresStepUpMfa`, activation requires a **fresh MFA** (an Authentik step-up flow —
  ADR-019); unmet → activation denied.
- **FR-PIM-6** On a successful activation, provision the Authentik group (reuse S005 sync) and set
  `expiresAt`. On **expiry**, the **scheduled sweep** (ADR-014) removes the membership and returns the
  assignment to **eligible** (not revoked — eligibility persists).
- **FR-PIM-7** A user may **deactivate early** (end the window before expiry) → immediate membership removal.
- **FR-PIM-8** The **reconcile** loop (FR-7) treats a **standing membership in a JIT role** (no active
  activation) as **drift** → removes it + alerts.
- **FR-PIM-9** Every activation / approval / expiry / deactivation is **audit-logged** (who, role, reason,
  duration, approver) and surfaced in the who-has-what view + export.

## 6. Non-functional (security dominates — this grants privilege)

| ID | NFR | Target |
|---|---|---|
| SEC-P1 | No standing privilege | a privileged role is **never** provisioned without an active window |
| SEC-P2 | No self-approval | activation approval reuses server-side SoD (requester ≠ approver, ADR-007) |
| SEC-P3 | Bounded window | activation ≤ `maxActivationHours`; server-enforced, never client-trusted |
| SEC-P4 | Reason mandatory | no activation without a reason (audit value) |
| SEC-P5 | Fail-closed | if approval/MFA is required and unresolved, access is **not** provisioned |
| AVL-P1 | Expiry reliability | the sweep removes an expired window within its schedule (≤ sweep interval) |
| AUD-P1 | Full activation trail | who/when/why/duration/approver — immutable, exportable (DORA/ISO) |

## 7. Compliance

- **DORA / ISO 27001** — privileged access is **time-boxed, reason-logged and approved** → strong
  least-privilege + access-control evidence (closes the standing-admin finding).
- **RNCP** — a portfolio-grade capability that **Authentik does not provide natively** → built on it
  (reinforces the build-vs-buy case, ADR-006).

## 8. Technology (reuse-first)

**No new stack.** Extends the existing NestJS workflow + the `role`/`assignment` model + the S005 Authentik
sync + the ADR-014 **scheduled-revocation sweep** (for expiry) + the ADR-007 **four-eyes** (for approval) +
the append-only audit. Step-up MFA is an **Authentik flow** (ADR-019), not re-implemented.

## 9. Success metrics

A privileged role can be marked JIT; an eligible user activates it for a bounded window with a reason (and
approval/MFA where required); login is enforced **only** during the window; the window auto-expires; a
standing membership in a JIT role is flagged as drift; every activation is in the audit export.

## 10. Dependencies

Authentik (group provisioning + enforcement + MFA flows) · the ADR-014 scheduled sweep (expiry) · the
ADR-007 approver resolution (approval) · ADR-019 (step-up MFA binding) · the assignment/role model + S005 sync.
