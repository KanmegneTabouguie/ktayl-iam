---
id: IGA-09
title: "EPIC: AI-agent / workload identity authorization"
status: Ready
type: Epic
epic: iam
milestone: "IGA — Access Governance v9 (workload identity authz)"
estimate: 13
labels: [epic, iam, security, ai]
priority: P3
assignee: AndreLiar
repo: andrelair-platform/ktayl-iam
project: 17
---

## Epic

The "most modern" leg of the reference model — *an AI agent is an identity*. The **identity lifecycle**
for non-human identities already exists (IGA-06 service accounts: request → dual-approval → scoped group →
Vault-ref credential → recertification). This epic adds the missing **per-action / per-resource
authorization**: a least-privilege policy attached to a service account, delivered as short-lived scoped
OAuth tokens instead of a static secret.

## Why

Authorization for non-human identities today is **coarse group membership** — there is no way to express
"Assistant RH can *read contracts* ✅, *modify salaries* ❌, *delete employee* ❌", and OAuth
client-credentials is only foundational (a Vault ref). The reference model (Workflow 6) treats the agent
as a first-class identity that obtains a **scoped token**, not a password. This is the portfolio
differentiator (the AI-Security-Architect layer) and builds directly on IGA-06.

## Scope (epic-level)
- [ ] Workload-identity authorization model: per-agent allowed actions × resource scopes (least-privilege policy on a service account)
- [ ] Wire OAuth2 **client-credentials** (Authentik) → the agent gets a short-lived token whose scopes/claims match its policy
- [ ] Policy evaluation at the protected API (scope check) + full audit of agent actions
- [ ] Agent "purpose" declaration reviewed at recertification (what it's for, what it may touch)
- [ ] Deny + audit a call outside the granted scope (verified on a real agent, e.g. an n8n workflow or the dms-classifier)

## Reference-model mapping
Level 5 *IA — Agent Governance · Workload/Managed Identity* + Workflow 6. Extends IGA-06 (service-account
lifecycle, ADR covering service accounts). Key decision → **ADR-020** (scoped client-credentials +
per-resource policy).

## Notes
New epic (2026-12-04), from the IAM reference-model gap analysis. Depends on IGA-06 (shipped). Highest
novelty / lowest urgency of the three new epics → P3.
