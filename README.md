# ktayl-iam

> **A custom-built access-governance platform** for the ktayl-solution IS — on top of **Authentik** (the IdP/directory, our "Entra"), it manages **per-application roles + user assignments**, runs **dual-approval (manager + role owner) access requests**, and **provisions Authentik groups** so login enforces them. Role/entitlement management, certification, SoD. Design: [`docs/`](docs/intro.md) (brief · PRD · architecture · access-role-model · ADRs).

**Initiative:** IS Foundations · **Layer:** ktayl-solution IS

> 🎓 **RNCP39583 certification — resume here (any agent or human):** read
> [`docs/08-certification/STATUS.md`](docs/08-certification/STATUS.md) (the progress dashboard) + the last
> entry of [`docs/08-certification/JOURNAL.md`](docs/08-certification/JOURNAL.md) **before** starting cert
> work — so you know where things stand and don't restart from scratch. ktayl-iam is the certification
> support project (4 blocs).

## Repository structure

```
backend/    NestJS API — domain logic, dual-approval workflow, Authentik-sync engine  (TypeScript)
frontend/   Next.js admin UI — app catalog, role editor, requests/approvals, who-has-what
docs/       design set (brief · prd · architecture · access-role-model · ADRs · sprint plan)
bmad/       stories → board #17
```

Datastore = PostgreSQL. Auth = Authentik OIDC (the platform never re-implements login). Stack rationale: ADR-006.

## Getting started (local dev)

```bash
# backend  (--legacy-peer-deps: the Nest 12 scaffold's peer-dep graph needs it)
cd backend && npm ci --legacy-peer-deps && npm run start:dev   # http://localhost:3000
# frontend
cd frontend && npm ci && npm run dev                            # http://localhost:3000 (use a different port)
```

## Epic backlog

| ID | Epic | Priority |
|---|---|---|
| IGA-01 | Access Governance platform (custom) — request → **dual approval (manager + role owner)** → provisioning to Authentik | P1 |
| IGA-02 | Role & entitlement model across business applications | P1 |
| IGA-03 | Access certification / recertification campaigns | P2 |
| IGA-04 | SCIM provisioning to business apps | P2 |
| IGA-05 | Segregation of Duties + access audit | P2 |

## License
MIT — see [LICENSE](LICENSE).
