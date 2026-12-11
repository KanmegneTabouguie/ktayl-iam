---
id: IGA-07
title: "EPIC: PIM — Just-In-Time privileged access elevation"
status: Ready
type: Epic
epic: iam
milestone: "IGA — Access Governance v7 (privileged access / PIM)"
estimate: 8
labels: [epic, iam, security]
priority: P2
assignee: AndreLiar
repo: andrelair-platform/ktayl-iam
project: 17
---

## Epic

Privileged Identity Management: a role can be marked **privileged / JIT** so a user is only ever
*eligible* for it and must **activate** it for a bounded window (with a reason, optional approval, and
optional step-up MFA). Activation grants the Authentik group membership; expiry auto-revokes it.

## Why

Today privileged access is **standing** — `ktayl-admin` is a sealed, audited break-glass group, and the
workflow has a break-glass override, but there is **no time-boxed elevation, no activation window, no
step-up at grant time**. Standing admin is the largest residual risk in the access model and a direct
audit/DORA finding. Maps to the reference model's **PIM / Privileged Access** (Level 3) — the Entra PIM
"eligible → active" pattern.

## Scope (epic-level)
- [ ] Mark a role as *privileged / JIT* (eligible-vs-active distinction on the assignment model)
- [ ] Activation request: eligible user activates for a bounded window (e.g. 1–8 h) with a mandatory reason
- [ ] Optional activation approval (reuse the four-eyes approver resolution) + optional step-up MFA (ties to IGA-08)
- [ ] Auto-expiry: the scheduled-revocation sentinel removes the Authentik membership when the window closes
- [ ] Activation audit (who / when / why / duration); standing membership in a JIT role reported as drift

## Reference-model mapping
Level 3 *Identity Governance → PIM / Privileged Access*. Builds on the existing scheduled-revocation
sentinel (ADR-014) and the four-eyes approver resolution (ADR-007). Key decision → **ADR-018**.

## Notes
New epic (2026-12-04), from the IAM reference-model gap analysis. Not previously on the roadmap.
Pairs with IGA-08 (step-up MFA at activation).
