# Sprint Plan — Workload / AI-Agent Identity Authorization (IGA-09)

> **BMAD artefact — SPRINT PLAN + READINESS GATE.** Decomposes IGA-09 into implementable stories with ACs +
> the readiness verdict. **Path C** (a security-boundary capability on the shipped IGA-06 lifecycle; no new
> stack). Elaborates [PRD](../01-product/iga-09-workload-authz-prd.md) +
> [Architecture](../02-architecture/iga-09-workload-authz-architecture.md) +
> [ADR-020](../02-architecture/adr/000-index.md#adr-020). **Status: DRAFT for review.**

## Sprint goal

**A non-human identity gets least-privilege, per-resource authorization: a policy of scopes + purpose on its
service account, a short-lived scoped token via client-credentials, and a protected API that allows an in-scope
call and denies (+ audits) an out-of-scope / expired / tampered one** — with the secret stored only hashed and
the purpose + scopes re-reviewed at recertification. Fully offline-demonstrable (ktayl-iam issues the token).

## Story breakdown

Each: parent epic · priority · estimate · acceptance criteria (happy + failure) · DoD.

### S061 — Workload authorization model (policy + credential)  · [IGA-09 / core] · P3 · 5
- **AC** ✓ additive migration on `service_account`: `scopes` text[] (default `{}`), `purpose` text (nullable), `workload_client_id` (unique, nullable), `workload_client_secret_hash` (nullable); ✓ config `WORKLOAD_TOKEN_TTL_SECONDS` (300) + `WORKLOAD_TOKEN_SIGNING_KEY` (blank → feature disabled, fail-closed); ✓ a scrypt hash helper (built-in crypto).
- **AC (fail)** ✗ migration inert on an empty table; ✗ empty `scopes` authorizes nothing (least-privilege default).
- **DoD** the policy + credential foundation exists on the service account; no new table, no new dependency.

### S062 — Scoped token issuance (client-credentials)  · [IGA-09 / integration] · P3 · 5
- **AC** ✓ admin `POST /service-accounts/:id/workload-credential` mints a `client_id` + `client_secret` (scrypt-hashed, returned once) + audits; ✓ `POST /oauth/token` (grant_type=client_credentials): constant-time secret check → an HS256 token `{sub, scope = granted ∩ requested, exp = now+TTL}`; ✓ audits `workload.token_issued`.
- **AC (fail)** ✗ invalid client_id/secret → `401`, no token; ✗ a requested scope outside the grant is dropped (only the intersection issued); ✗ signing key blank → endpoint disabled (fail-closed).
- **DoD** an account with a minted credential obtains a short-lived scoped token; the secret is never stored/returned in clear (verified live).

### S063 — Scope enforcement guard + protected resource  · [IGA-09 / security] · P3 · 5
- **AC** ✓ a `WorkloadTokenGuard` verifies the bearer (signature + expiry) + a `@RequireScope('x')` decorator; ✓ a protected demo `GET /workload/contracts` requires `contracts:read` → in-scope `200` + audit `workload.action`; ✓ out-of-scope → `403` + audit `workload.denied`; ✓ expired/tampered/missing → `401` + audit.
- **AC (fail)** ✗ default-deny (no/blank scope → denied); ✗ a user session cookie does NOT satisfy a workload scope (the two planes are distinct).
- **DoD** enforcement is provable: in-scope allowed, every other path denied + audited (verified live end-to-end).

### S064 — Governed policy management + recert review  · [IGA-09 / workflow] · P3 · 3
- **AC** ✓ admin `PATCH /service-accounts/:id/workload-policy` sets `scopes` + `purpose` (governed, audited `workload.policy_updated`); ✓ the account's `scopes` + `purpose` are surfaced in the service-account recertification view (what it's for / what it may touch); ✓ a reviewer can tighten (smaller set) or revoke.
- **AC (fail)** ✗ policy writes are admin-gated; ✗ audit append-only.
- **DoD** scopes/purpose are a governed, audited, re-reviewed policy — not a static config.

### S065 — Admin UI + agent-action evidence  · [IGA-09 / ui] · P3 · 5
- **AC** ✓ an admin screen to view/edit an account's scopes + purpose, mint/rotate its workload credential (secret shown once), and see the token/action trail (issued / allowed / denied); ✓ CSV/JSON export of the agent-action evidence; ✓ RGAA (gate axe).
- **AC (fail)** ✗ admin-gated (`service_accounts:manage`); ✗ the secret is shown exactly once and never re-displayed.
- **DoD** an admin governs an agent's authorization and reads its full action trail from the UI.

> **Later (not this epic):** a full OAuth2 authorization server (user flows/refresh/introspection); Authentik
> as the token issuer; externalised enforcement (gateway / OPA sidecar); binding the demo scope to a real
> production agent (n8n / dms-classifier).

**Sprint total ≈ 23 pts.** Sequence: **S061 (model) → S062 (token) → S063 (enforcement) → S064 (governed
policy + recert) → S065 (UI + evidence).**

## Readiness gate

| Check | Verdict |
|---|---|
| Business need grounded | ✅ [PRD](../01-product/iga-09-workload-authz-prd.md) — coarse group-only authz + static secrets for agents is the reference-model gap |
| Product contract (FR/NFR/compliance) | ✅ PRD §5–§7 (FR-WL-1..7, SEC-WL1..4, DORA/ISO/AI-Act) |
| Architecture + ADR | ✅ [Architecture](../02-architecture/iga-09-workload-authz-architecture.md) + [ADR-020](../02-architecture/adr/000-index.md#adr-020) |
| Threat model | ✅ T36–T40 (over-privilege, leaked static cred, secret-at-rest, forgery, repudiation) = security-gate blockers |
| Stack decided | ✅ no new dependency — HS256 JWT + scrypt via Node built-in `crypto`; policy on the IGA-06 service account |
| Reuse disciplined (Path C) | ✅ builds on the shipped IGA-06 lifecycle + audit + guard/decorator pattern + recertification surface |
| Testability without the cluster | ✅ fully offline — ktayl-iam issues the token; mint → token → in-scope `200` / out-of-scope `403` / expired reject |
| Open (confirm at build start, not blockers) | ⚠️ (a) token **issuer** — ktayl-iam (chosen, offline-demonstrable) vs Authentik client-credentials (prod option, ADR-020); (b) scope **granularity** — flat `resource:action` strings (chosen) vs structured action×resource objects; (c) the demo protected resource (a synthetic `/workload/contracts` vs wiring a real agent now). |

**Verdict: PASS (Path C).** Design set complete, no new stack, every mechanism reuses a shipped building block
(the IGA-06 account, the audit, the guard/decorator pattern, the recert surface). Issuing the token in-platform
keeps policy+scope+audit together and makes it live-verifiable with Authentik/the cluster down. Open items are
build-start policy choices, not design blockers.

## After validation

1. Confirm the planning set (PRD + architecture + ADR-020) + the open items at build start.
2. Author S061–S065 under `bmad/stories/iam/iga-09-workload-authz/` (board #17 / epic IGA-09).
3. Build in sequence — **model → token → enforcement → governed policy/recert → UI/evidence** — with the
   T36–T40 security-gate blockers cleared and the **live QA gate** (mint → token → in-scope allow →
   out-of-scope deny → expired/tampered reject, on the deployed dev) passed before prod promotion.
