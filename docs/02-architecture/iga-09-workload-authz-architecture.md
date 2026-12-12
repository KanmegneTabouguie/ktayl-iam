# Architecture — Workload / AI-Agent Identity Authorization (IGA-09)

> **BMAD/SA artefact.** How per-resource authorization for non-human identities fits the custom platform: an
> authorization policy (scopes + purpose) on the IGA-06 service account, a ktayl-iam-issued short-lived scoped
> token via client-credentials, and a `WorkloadTokenGuard` + `@RequireScope` enforcing it at the protected API.
> Elaborates [PRD](../01-product/iga-09-workload-authz-prd.md) + [ADR-020](./adr/000-index.md#adr-020).
> **Status: DRAFT.**

## 1. Where workload authz sits (the division of labour)

```
   IGA-06 lifecycle (shipped)              IGA-09 authorization (new)
   request → dual-approval → active        policy: scopes[] + purpose on the service account
   Authentik group + Vault-ref secret       workload credential: client_id + scrypt(client_secret)
        │ (SSO / Authentik-API auth)              │ (policy-enforced API auth)
        ▼                                         ▼
   Authentik  (unchanged)            ktayl-iam  /oauth/token (client-credentials)
                                          │ validate secret → sign short-lived token {sub, scope⊆granted, exp}
                                          ▼
                            protected API  +  WorkloadTokenGuard + @RequireScope
                                 ├─ verify signature + expiry + scope → allow + audit workload.action
                                 └─ fail any check → 401/403 + audit workload.denied
```

- **Two credentials, two planes.** IGA-06's Authentik app-password stays the account's **SSO/Authentik-API**
  credential (unchanged). IGA-09 adds a **separate** workload `client_secret` for the **policy-enforced API**
  plane — scoped and short-lived. They never mix.
- **ktayl-iam is the token authority** because it owns the policy. Issuing the scoped token in-platform keeps
  policy → scope → audit in one place and makes the whole thing **demonstrable offline** (ADR-020). Authentik
  as the issuer is the documented production alternative, not built here.

## 2. Token lifecycle (state)

```mermaid
stateDiagram-v2
    [*] --> NoCredential: account active, no workload credential
    NoCredential --> Credentialed: admin mints client_id + client_secret (scrypt-hashed; secret shown once)
    Credentialed --> TokenIssued: POST /oauth/token (valid secret) -> short-lived scoped token
    TokenIssued --> Allowed: protected call, scope present + token valid -> 200 + audit action
    TokenIssued --> Denied: out-of-scope / expired / tampered -> 403/401 + audit denied
    Credentialed --> Credentialed: rotate (re-mint) -> old secret invalid
```

**Invariants.** The granted scope set is **least-privilege** — empty authorizes nothing (SEC-WL1). The token
is **short-lived** (TTL config) and carries only granted∩requested scopes (SEC-WL2). The client secret is
**never stored in clear** (scrypt hash; returned once — SEC-WL3). A token failing **signature or expiry** is
rejected before any scope check (SEC-WL4). Every issuance + allowed + denied is **audited** (AUD-WL1).

## 3. Data model delta (additive migration, on the IGA-06 service account)

| Column | Type | Meaning |
|---|---|---|
| `scopes` | text[] (default `{}`) | the least-privilege granted set (`resource:action`); empty = deny all |
| `purpose` | text, nullable | the human declaration of what the agent is for (reviewed at recert) |
| `workload_client_id` | varchar, nullable, unique | the client-credentials id (null until minted) |
| `workload_client_secret_hash` | varchar, nullable | scrypt(`salt$hash`) of the client secret — never the value |

No new table — the policy + credential live on the existing `service_account` row (it already carries status,
owner, recert clock). The token itself is **stateless** (signed JWT, not persisted).

## 4. Key flows

1. **Mint credential (admin)** — generate a `client_id` (e.g. `wl-<name>`) + a random `client_secret`; store
   `scrypt(secret)`; return the secret **once** (never retrievable again). Audit `workload.credential_minted`.
   Rotating re-mints (old secret invalidated).
2. **Set policy (admin, governed)** — set the account's `scopes` (least-privilege) + `purpose`. Audit
   `workload.policy_updated`. A tightening/removal is just a smaller set.
3. **Token (`POST /oauth/token`, client-credentials)** — look up by `client_id`; **constant-time** verify the
   secret against the stored scrypt hash; if a `scope` param is given it must be **⊆ granted** (else only the
   intersection is issued); sign an HS256 JWT `{ sub: client_id, scope: "<space-joined>", iat, exp: iat+TTL }`.
   Invalid creds → `401`. Audit `workload.token_issued`.
4. **Enforce (`WorkloadTokenGuard` + `@RequireScope('x')`)** — extract the bearer, **verify HMAC signature**
   + **expiry**, parse `scope`; the decorator's required scope must be present → allow; else `403`. A
   malformed/missing/expired/tampered token → `401`. Deny paths audit `workload.denied`; allowed calls audit
   `workload.action`.
5. **Protected demo resource** — a minimal `GET /workload/contracts` guarded by `@RequireScope('contracts:read')`
   to prove enforcement end-to-end (an agent with the scope gets `200`; without it `403`).
6. **Recertification** — the account's `scopes` + `purpose` are surfaced in the IGA-06/IGA-03 recert review so
   the reviewer attests *what the agent is for* and *what it may touch*, and can tighten or revoke.

## 5. Reuse map (why this is Path C built on shipped parts)

| Workload-authz need | Reused building block |
|---|---|
| Identity + lifecycle + owner + recert clock | the **IGA-06 service account** (adds policy columns, no new table) |
| Dual-approval / governed change | the existing **service-account request** + admin-gated writes |
| Audit of issuance + actions | the existing **append-only audit** |
| Enforcement pattern | the **AuthenticatedGuard** + `@AdminOnly` decorator model → a new `WorkloadTokenGuard` + `@RequireScope` |
| Re-review of purpose/scopes | the **recertification** surface (IGA-03 reviewer UI / IGA-06 SA recert) |
| Crypto | Node built-in **`crypto`** (HMAC-SHA256 JWT + `scrypt`) — no new dependency |

## 6. Security (threat model additions)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T36 | Elevation | an agent acts beyond its purpose (modify salaries) | least-privilege scopes, default-deny + `@RequireScope` (SEC-WL1, FR-WL-4/5) |
| T37 | Information disclosure | a leaked credential grants everything forever | short-lived scoped token replaces the static secret (SEC-WL2) |
| T38 | Information disclosure | client secret read from a DB dump | stored **scrypt-hashed**, value shown once (SEC-WL3) |
| T39 | Spoofing / Tampering | forged or altered token | HS256 signature verification; expiry check (SEC-WL4) |
| T40 | Repudiation | "the agent never did that" | every issuance + allowed + denied call is an immutable audit row (AUD-WL1) |

## 7. Operational

- **Config** — `WORKLOAD_TOKEN_TTL_SECONDS` (e.g. 300) + `WORKLOAD_TOKEN_SIGNING_KEY` (secret, Vault→ESO in
  prod; blank → the token endpoint + guard are **disabled**, fail-closed). Policy values, not hardcoded.
- **Verification without the cluster** — fully offline: mint a credential, `POST /oauth/token` for a token,
  call the protected demo resource in-scope (`200`) and out-of-scope (`403`), and prove an expired/tampered
  token is rejected. No Authentik needed (ktayl-iam is the issuer).
- **Prod gate** — Path C: full L0–L4 + the **live QA gate** (mint → token → in-scope allow → out-of-scope
  deny → expired/tampered reject, on the deployed dev) before promotion; T36–T40 are security-gate blockers.
- **Real-agent target** — the demo scope maps to a real agent later (an n8n workflow or the dms-classifier)
  without changing the enforcement model.
