# PRD — Workload / AI-Agent Identity Authorization (IGA-09)

> **BMAD artefact — EPIC PRD.** The product contract for per-action / per-resource authorization of non-human
> identities (service accounts, AI agents) on the custom access-governance platform. Elaborates the epic
> **IGA-09** (board #17) + [ADR-020](../02-architecture/adr/000-index.md#adr-020). **Status: DRAFT for review.**

## 1. Problem & goal

Non-human identities have a governed **lifecycle** (IGA-06: request → dual-approval → scoped Authentik group →
Vault-ref credential → recertification) but only **coarse group-membership authorization** and a **static
secret**. There is no way to express *"Assistant RH can **read** contracts ✅, **modify** salaries ❌, **delete**
an employee ❌"*, and a leaked static credential grants everything the account's groups allow, forever. The
modern IAM reference model (Workflow 6 / Level-5 agent governance) treats an agent as a first-class identity
that obtains a **short-lived scoped token**, not a password.

**Goal:** add **least-privilege, per-resource authorization** for workload identities — a policy of *allowed
actions × resource scopes* attached to a service account, delivered as a **short-lived scoped token** via an
**OAuth2 client-credentials** grant. A protected API **enforces the scope** (deny + audit out-of-scope calls);
the agent's **purpose** is declared and re-reviewed at recertification. This is the AI-Security-Architect
differentiator and builds directly on IGA-06.

## 2. Core concept (the agent gets a scoped token, not a password)

```
service account (IGA-06, active)  +  authorization policy { scopes: [contracts:read], purpose }
        │ holds a workload client_id + client_secret (scrypt-hashed; shown once at mint)
        ▼  POST /oauth/token  (grant_type=client_credentials, client_id, client_secret[, scope])
   ktayl-iam validates the secret → issues a SHORT-LIVED signed token  { sub, scope ⊆ granted, exp }
        │
        ▼  the agent calls a protected API with  Authorization: Bearer <token>
   WorkloadTokenGuard verifies (signature + expiry) → @RequireScope('contracts:read')
        ├── scope present  → allow  + audit workload.action
        └── scope absent   → 403    + audit workload.denied   (least-privilege, default-deny)
```

- **Policy = scopes × purpose.** Scopes are `resource:action` strings (e.g. `contracts:read`,
  `salaries:write`); the granted set is **least-privilege** (empty = deny everything). The **purpose** is a
  human declaration of what the agent is for.
- **Short-lived token, not a static secret.** The client-credentials grant issues a token with a small TTL
  (config, e.g. 300 s) carrying only the granted scopes → a leaked token expires fast and is already scoped.
- **Enforcement at the resource.** The protected API checks the required scope against the token; an
  out-of-scope call is **denied + audited** (never silently allowed).
- **ktayl-iam is the token authority** (it owns the policy, so it issues the scoped token) — see ADR-020
  (*issuer: ktayl-iam vs Authentik*); this keeps policy + scoping + audit in the IGA brain and is
  demonstrable with Authentik/the cluster down.

## 3. In scope (epic)

| # | Capability |
|---|---|
| Authorization policy | a service account carries a least-privilege `scopes` set (`resource:action`) + a declared `purpose` |
| Workload credential | ktayl-iam mints a `client_id` + `client_secret` (scrypt-hashed, shown once) for the client-credentials grant |
| Scoped token issuance | `POST /oauth/token` (client-credentials) → a short-lived signed token whose `scope` = granted (∩ requested) |
| Scope enforcement | a guard + `@RequireScope` on a protected API; an out-of-scope / expired / tampered token is denied |
| Agent-action audit | every token issuance + every allowed/denied call is append-only evidence |
| Governed policy + recert | scopes + purpose are set by an admin (governed) and **re-reviewed at recertification** |
| Admin UI + evidence | an admin edits an account's scopes/purpose and sees the token/action trail |

## 4. Out of scope (this epic)

- **Replacing the Authentik app-password** that IGA-06 mints for **Authentik-group SSO/API** — the workload
  client-credentials secret is a **separate**, scoped credential for the policy-enforced API; the two coexist.
- **A full OAuth2 authorization server** (user flows, refresh tokens, PKCE, token introspection endpoint) —
  only the **client-credentials** grant + local verification is in scope.
- **Externalising enforcement to a sidecar / API gateway / OPA** — enforcement is an in-process guard on the
  protected API for now (a gateway/OPA is a later option, not the core).
- **Authentik-issued tokens** as the shipped path — ktayl-iam issues (offline-demonstrable); Authentik as the
  issuer is the documented production alternative (ADR-020), not built here.

## 5. Functional requirements

- **FR-WL-1** A service account carries an authorization policy: a **`scopes`** set (`resource:action`
  strings) + a **`purpose`**. The granted set is **least-privilege** — an empty set authorizes **nothing**.
- **FR-WL-2** ktayl-iam **mints a workload credential** for an account: a `client_id` + a `client_secret`
  (stored **scrypt-hashed**, never in clear; returned **once** at mint/rotate). Admin/governed action.
- **FR-WL-3** **`POST /oauth/token`** (`grant_type=client_credentials`, `client_id`, `client_secret`,
  optional `scope`): validate the secret (constant-time) → issue a **short-lived signed token** (`sub` =
  client_id, `scope` = granted **∩** requested, `exp` = now + TTL). Invalid creds → `401`.
- **FR-WL-4** A **protected API** endpoint declares a **required scope** (`@RequireScope('contracts:read')`);
  a guard verifies the token (**signature + expiry**) and allows **iff** the scope is present.
- **FR-WL-5** An **out-of-scope / expired / tampered / missing** token is **denied (`401`/`403`) + audited**
  (`workload.denied`) — never silently allowed (default-deny, SEC-WL1).
- **FR-WL-6** Every **token issuance** (`workload.token_issued`) and every **allowed call**
  (`workload.action`) is **audit-logged** (account, scopes, outcome) — full agent-action trail.
- **FR-WL-7** An account's **scopes + purpose** are **re-reviewed at recertification** (IGA-06/IGA-03) — the
  reviewer sees *what it's for* and *what it may touch*, and can tighten/revoke.

## 6. Non-functional (security dominates)

| ID | NFR | Target |
|---|---|---|
| SEC-WL1 | Least-privilege, default-deny | an empty scope set authorizes nothing; only a granted (and requested) scope passes |
| SEC-WL2 | Short blast radius | the token is short-lived (TTL config, e.g. 300 s) + scoped → a leak expires fast, limited to its scopes |
| SEC-WL3 | No secret at rest in clear | the client secret is stored **scrypt-hashed**; the value is returned once at mint and never again |
| SEC-WL4 | Tamper / forgery resistant | the token is signed (HS256, config key); an altered/unsigned token fails verification |
| AUD-WL1 | Full agent-action trail | every issuance + allowed + denied call is immutable, exportable evidence |

## 7. Compliance

- **DORA / ISO 27001 / EU AI-Act (agentic) / Solvency-II** — least-privilege authorization + short-lived
  credentials + a full action trail for **non-human / AI-agent** identities is a forward-looking, named
  control (the agent-governance frontier); demonstrable least-privilege parity with human access.
- **RNCP** — the portfolio differentiator (the AI-Security-Architect layer) built on the shipped IGA-06
  service-account lifecycle.

## 8. Technology (reuse-first, no new stack)

**No new runtime dependency.** The token is an **HS256 JWT** signed with Node's built-in `crypto` (HMAC-SHA256);
the client secret is hashed with built-in **`scrypt`** (no bcrypt dep). Builds on the **IGA-06 service-account**
model (adds scopes + purpose + a workload credential), the existing **append-only audit**, the **Authenticated
Guard**/decorator pattern (a new `WorkloadTokenGuard` + `@RequireScope`), and the **recertification** surface
(IGA-03/IGA-06). TTL + signing key are **config** (`WORKLOAD_TOKEN_TTL_SECONDS`, `WORKLOAD_TOKEN_SIGNING_KEY`).
Live-verifiable **offline** (mint creds → get a token → an in-scope call `200`, an out-of-scope call `403`).

## 9. Success metrics

An agent with `scopes:[contracts:read]` gets a short-lived token from `/oauth/token`, reads contracts (`200`),
and is **denied** (`403` + audit) when it tries `salaries:write`; an expired/tampered token is rejected; the
secret is never stored in clear; the reviewer sees the agent's purpose + scopes at recertification. No static
all-powerful secret.

## 10. Dependencies

The **IGA-06 service-account** lifecycle (shipped) · the **append-only audit** · the **recertification**
surface (IGA-03 / IGA-06) · the **AuthenticatedGuard**/decorator pattern ·
[ADR-020](../02-architecture/adr/000-index.md#adr-020).
