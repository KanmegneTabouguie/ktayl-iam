# ktayl-iam — product backlog

**Board:** Project #17 · **Initiative:** IS Foundations · **Home repo:** `ktayl-iam`

**A custom-built access-governance platform** (NestJS + Next.js + Postgres) on top of **Authentik** — per-application roles + user assignments, **dual-approval (manager + role owner)** access requests, provisioning Authentik groups so login enforces them. Certification, SoD.

| ID | Epic | Priority |
|---|---|---|
| IGA-01 | Access Governance platform (custom) — request → dual approval (manager + role owner) → provisioning | P1 |
| IGA-02 | Role & entitlement model across business applications | P1 |
| IGA-03 | Access certification / recertification campaigns | P2 |
| IGA-04 | SCIM provisioning to business apps | P2 |
| IGA-05 | Segregation of Duties + access audit | P2 |
| IGA-06 | Governed service / technical-account provisioning | P2 |
| IGA-07 | PIM — Just-In-Time privileged access elevation | P2 |
| IGA-08 | Conditional Access / risk-based authentication | P2 |
| IGA-09 | AI-agent / workload identity authorization | P3 |

## Reference-model mapping (IAM/IGA north star — Entra / Hannover-Re)

The product is benchmarked against the modern enterprise IAM reference (HR → provisioning → SSO/MFA →
access-request → recertification → leaver → agent identity). The 6 gaps from that gap-analysis map to the
backlog as follows — **3 already existed, 3 are new** (added 2026-12-04):

| Reference-model workflow / level | Epic | State |
|---|---|---|
| W1 Joiner + W5 Leaver (HR→provision, JML) | shipped (IGA-06 era, lifecycle v3) | ✅ live |
| W3 Access request + four-eyes approval | IGA-01 | ✅ live |
| W4 Recertification / Access Reviews | **IGA-03** | ✅ code-complete (S050–S054) : clock + item, scheduler auto annuel, décision reviewer (no self-review), auto-révocation fail-safe, UI `/me/reviews`. **Automatique + annuel** (rolling, reviewer = role owner) |
| App provisioning / SCIM (W1 step 4) | **IGA-04** | ✅ code-complete (S055–S060) : modèle connecteur + scim_link, client SCIM 2.0, fan-out joiner (create) / leaver (deactivate) membership-driven, réconciliation planifiée (drift heal + alerte T34), UI admin + evidence. **Outbound SCIM 2.0** (ktayl-iam = client), opt-in par app, fail-safe. Client vérifié end-to-end contre un mock SCIM 2.0 réel |
| SoD conflict engine | **IGA-05** | ✅ code-complete (S044–S049) : catalogue de règles, détection fail-closed au grant, exception four-eyes time-boxed + reprise, expiry + scan des violations, rapport evidence, UI admin. SoD = role-pair ; éligibilité par service = contrôle séparé (IGA-02) |
| W6 agent-identity *lifecycle* | IGA-06 | ✅ live |
| W2 Conditional Access / MFA / risk | **IGA-08** | ✅ code-complete (S038–S043; tier→Authentik policy binding + drift reconcile + PIM step-up freshness + tier-change/evidence + admin-MFA gap report). **MFA activation deferred to go-live** (runbook `iga-08-s040-mfa-go-live-runbook.md`). |
| PIM / JIT privileged access | **IGA-07** | ✅ built (BMAD set + S031–S037; core + UI live-verified) |
| W6 agent-identity *fine-grained authz* | **IGA-09** | ✅ code-complete (S061–S065) : modèle scopes+purpose+credential, émission token client-credentials (HS256+scrypt, no new dep), `WorkloadTokenGuard`+`@RequireScope` (deny+audit), politique gouvernée + review au recert, UI admin + evidence. **Least-privilege** sur le service account, offline. Vérifié end-to-end (token→in-scope 200/out-of-scope 403/tampered 401 + piste d'audit) |

Delivery-path sizing: each of IGA-03/04/05/07/08/09 is a feature-epic (Path B/C) → full BMAD lifecycle
(PRD/architecture/ADR → stories → sprint readiness gate) before build. New architectural decisions:
**ADR-018** (PIM activation), **ADR-019** (Conditional-Access ↔ Authentik flow binding), **ADR-020**
(workload-identity scoped-token authz), **ADR-021** (SoD role-pair engine), **ADR-022** (automatic annual
recertification), **ADR-023** (outbound SCIM 2.0 — ktayl-iam is the SCIM client).

## State caveats (2026-12-04)

- **Home repo moved** to `KanmegneTabouguie/ktayl-iam` (the `andrelair-platform` org is suspended). Story
  frontmatter still carries `repo: andrelair-platform/ktayl-iam` / `project: 17` for continuity with the
  older stories — treat those as historical refs.
- **BMAD→issue sync is DEAD** (the org-shared reusable workflow lived on the suspended org) → these story
  files are the source of truth; issues are not auto-created.
- **6 premature issues** `KanmegneTabouguie/ktayl-iam#1–#6` were hand-created ahead of this planning
  (bypassing BMAD) and use an inconsistent numbering (IGA-04/08/09/10). They are superseded by the epics
  here — to be reconciled (relabel to IGA-03/04/05/07/08/09 or close + regenerate once sync is restored).
