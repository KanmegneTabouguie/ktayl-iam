---
id: IGA-08
title: "EPIC: Conditional Access / risk-based authentication"
status: Ready
type: Epic
epic: iam
milestone: "IGA — Access Governance v8 (conditional access)"
estimate: 8
labels: [epic, iam, security]
priority: P2
assignee: AndreLiar
repo: andrelair-platform/ktayl-iam
project: 17
---

## Epic

The **Identity-Protection** layer of the reference model. Authentication stays delegated to Authentik
(ADR-001); this epic adds the **context/risk policy layer** — MFA enforcement, geo/IP/session conditions,
and tier-aware policy binding — so access is conditional on *how* and *from where* the user authenticates,
not just *whether* they hold the role.

## Why

Access is currently **static**: once a role is approved it's granted until revoked — no device posture,
location, time-of-day, or risk conditions, and MFA enrollment isn't enforced. This is the biggest gap
versus the Entra reference (Workflow 2: *password + MFA + device + location + risk level*). Most of the
capability is **Authentik-native** — the work is to orchestrate it and make the governance platform
**tier-aware**, not to rebuild authentication.

## Scope (epic-level)
- [ ] Define Conditional-Access-style policies in Authentik flows (require MFA for restricted-tier apps; geo/IP; session duration; deny high-risk/impossible-travel)
- [ ] Make the platform **tier-aware**: an app's `tier` (public/internal/restricted) drives which Authentik policy/flow binding applies when its group is provisioned
- [ ] Mandatory MFA enrollment for admins (and privileged/JIT activation step-up — ties to IGA-07)
- [ ] Surface the applied policy per app in the who-has-what / audit views

## Reference-model mapping
Level 2 *Conditional Access · MFA* + the *Identity Protection* box of Workflow 2. Orchestration over
Authentik, not a new auth stack. Key decision → **ADR-019** (tier → Authentik flow-binding mapping).

## Notes
New epic (2026-12-04), from the IAM reference-model gap analysis. Scope deliberately framed as
*configuration + a thin binding layer* — most risk/MFA logic lives in Authentik.
