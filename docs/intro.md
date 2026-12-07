---
slug: /
sidebar_position: 0
title: ktayl-IAM — Access Governance
---

# ktayl-IAM — Access Governance

**ktayl-iam** is a custom-built **Access Governance / IGA platform** for the ktayl-solution
information system — a **NestJS API + Next.js admin UI + PostgreSQL** application that sits on top of
**Authentik** (the IdP / directory / enforcement layer — our "Entra").

It is the **system of record** for *"who has which role in which app"*: it models
**Applications → Roles → user assignments**, runs **dual-approval (manager + role owner) access
requests** (four-eyes), and **provisions Authentik groups + memberships** so that login enforces them.
The platform governs — it never re-implements authentication. **Authentik enforces at login**; ktayl-iam
decides and feeds the groups Authentik gates on. Role/entitlement management, access certification and
Segregation of Duties (SoD) are all first-class concerns.

**Initiative:** IS Foundations · **Layer:** ktayl-solution IS · **Board:** #17

## Documentation map

- **Product** — business framing: the [brief](01-product/brief.md) and the
  [PRD](01-product/prd.md).
- **Architecture** — the [solution architecture](02-architecture/solution-architecture.md)
  (C4 context/container views), the [NFR register](02-architecture/nfr-register.md), the
  [threat model](02-architecture/threat-model.md) and the [ADR log](02-architecture/adr/000-index.md).
- **Access & Authorization Model** — the
  [access role & tier model](03-access-model/access-role-model.md), the
  [operation-authorization model](03-access-model/operation-authorization-model.md), the
  [app authorization bindings](03-access-model/app-authz-bindings.md) and the
  [Homer RBAC spec](03-access-model/homer-rbac-spec.md).
- **Capability Designs** — the
  [external collaborator onboarding](04-capabilities/external-collaborator-onboarding.md) and the
  [frontend redesign](04-capabilities/frontend-redesign.md).
- **Delivery & Sprints** — the sprint plans and lifecycle retrospective:
  [IGA v1](05-delivery/iga-v1-sprint-plan.md), [IGA v2 (multi-user)](05-delivery/iga-v2-multiuser-sprint-plan.md),
  [IGA v3 (lifecycle)](05-delivery/iga-v3-lifecycle-sprint-plan.md) and the
  [IGA v3 retrospective](05-delivery/iga-v3-lifecycle-retrospective.md).

See also the **five business exchanges** (the key consumer ↔ capability flows, C4-C2 + per-exchange
sequences): [business exchanges](02-architecture/business-exchanges.md).
