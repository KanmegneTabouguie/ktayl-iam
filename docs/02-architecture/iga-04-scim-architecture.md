# Architecture — SCIM Provisioning to Business Apps (IGA-04)

> **BMAD/SA artefact.** How outbound SCIM 2.0 provisioning fits the custom platform: SCIM fields on the
> `application` + a **`scim_link`** connector-state entity, a **`ScimClient`** (SCIM 2.0 `/Users`), and a
> **`ScimService`** fan-out hooked into the existing `provision` / `revoke` + the ADR-014 reconcile sweep.
> Elaborates [PRD](../01-product/iga-04-scim-prd.md) + [ADR-023](./adr/000-index.md#adr-023). **Status: DRAFT.**

## 1. Where SCIM sits (the division of labour)

```
   governed decision (grant / revoke / recert / leaver)        business app
        │                                                          │ own user table
        ▼  SyncService.provision/revoke (existing)                 │ SCIM 2.0 /Users
   Authentik group membership (SSO) ── existing, unchanged         │
        │                                                          ▼
        └──► ScimService fan-out (new) ──ScimClient──► POST/PATCH /Users (create / active:false)
                 │ membership-driven (active-assignment count per app)
                 │ idempotent via scim_link.externalId + fail-safe (error → reconcile)
                 └──► scheduled reconcile: expected active set  vs  remote /Users → heal + alert
```

- **ktayl-iam owns the SCIM client.** Provisioning state, evidence, idempotency and reconcile live in the
  governed platform. **Authentik is untouched** — it remains the SSO/enforcement layer; it does not speak SCIM
  to the apps (ADR-023).
- **SCIM runs *alongside* the existing Authentik-group provisioning**, not instead of it: `provision` keeps
  adding the Authentik group (login) **and** now fans out a SCIM push (the app's own account). The two are
  independent and each fail-safe.

## 2. Connector-link state machine

```mermaid
stateDiagram-v2
    [*] --> Active: first active assignment to a SCIM app -> create/reactivate remote user (externalId stored)
    Active --> Deprovisioned: last active access lost -> PATCH active:false
    Active --> Error: SCIM call failed -> grant kept, link flagged
    Error --> Active: reconcile re-applies successfully
    Deprovisioned --> Active: access regained -> reactivate
```

**Invariants.** A governed grant is **never rolled back** by a SCIM failure (SEC-SC2) — the link goes `error`
and the reconcile heals it. A remote user is deactivated **only** when the app-level active-assignment count
is **0** (SEC-SC1 — revoking one of two roles must not orphan the user from the app). Create is **idempotent**
(guarded by a stored `externalId`, else a `userName` lookup) — no duplicate remote users. Deactivate is
`active:false`, **never a hard delete** (auditability).

## 3. Data model delta (additive migrations)

### `application` — the per-app connector
| Column | Type | Meaning |
|---|---|---|
| `scim_enabled` | boolean, default false | is this app SCIM-provisioned |
| `scim_base_url` | varchar, nullable | the app's SCIM 2.0 base (e.g. `https://app/scim/v2`) |

> The connector **bearer token** is **not** stored in the row — it is resolved from config/secret per app
> (`SCIM_<SLUG>_TOKEN`, default `SCIM_TOKEN`; Vault→ESO in prod), keeping the secret out of the DB (SEC-SC3),
> mirroring how the Authentik API token is config, not a column.

### `scim_link` (new entity) — the connector state per (app, user)
| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | — |
| `application_id` | fk application (ON DELETE CASCADE) | the target app |
| `user_id` | matricule | the governed user |
| `external_id` | varchar, nullable | the remote SCIM user id (the handle for patch/deactivate) |
| `status` | enum | `active` / `deprovisioned` / `error` |
| `last_synced_at` | timestamptz, nullable | last successful push |
| `last_error` | text, nullable | last failure message (fail-safe trail) |

Unique on `(application_id, user_id)`; indexed on `(status)` so the reconcile finds `error` links cheaply.

## 4. Key flows

1. **Joiner (on provision)** — after the existing Authentik-group grant, if `role.application.scim_enabled`:
   compute the user's active-assignment count to that app; on the transition **0 → ≥1**, ensure the remote
   user exists — look up by `userName` (the matricule/UPN), **create** if absent (SCIM `POST /Users`, core
   schema, `active:true`), else **PATCH `active:true`**; upsert the `scim_link` (`externalId`, status
   `active`); audit `scim.provisioned`. Best-effort + **non-fatal** (like the IGA-08 bind-at-provision): a
   failure flags the link `error`, never undoes the grant.
2. **Leaver (on revoke)** — when the app-level active count drops to **0** (the revoke that removed the last
   access — manual, recertification auto-revoke, or leaver): **PATCH `active:false`** on the remote user, mark
   the link `deprovisioned`, audit `scim.deprovisioned`. Idempotent (already-deprovisioned → no-op).
3. **Idempotency** — create is guarded by `externalId` then a `userName` filter query; a second provision
   finds the user and patches rather than duplicating (FR-SC-5).
4. **Fail-safe** — any SCIM HTTP error → the link is saved `error` + message; the governed grant is unchanged;
   the reconcile re-applies (FR-SC-6, SEC-SC2) — exactly the `markPending` discipline already used for
   Authentik.
5. **Reconcile (scheduled, hourly — reuse the ADR-014 sweep)** — per SCIM-enabled app: **expected** =
   `{users with ≥1 active assignment to the app}`; **remote** = `GET /Users` (active). `expected \ remote` →
   create; `remote \ expected` (that we govern) → deactivate; refresh `scim_link`; alert on a non-zero drift.
   Config-gated: an app with no base URL / token is skipped (left pending), mirroring
   `AuthentikClient.configured`.
6. **Evidence** — every push is an append-only audit row; the admin provisioning view lists each `scim_link`
   (app, user, external id, status, last error); exportable for the auditor (orphan-account closure).

## 5. Reuse map (why this is Path B, not greenfield)

| SCIM need | Reused building block |
|---|---|
| Fan-out hook on grant / revoke | the existing **`SyncService.provision` / `revoke`** seams (SCIM runs alongside the Authentik group) |
| Scheduled drift heal | the **ADR-014 reconcile sweep** (`@Cron`) + the `computeDrift` shape |
| Config-gated-then-pending | **`AuthentikClient.configured`** + `markPending` — identical fail-safe discipline |
| HTTP+JSON client | mirror **`AuthentikClient`** (fetch, bearer, CA trust) for a **`ScimClient`** |
| Deprovision triggers | the **leaver/recertification revoke** paths (ADR-014 / IGA-03) already fire `revoke` |
| Evidence | the existing **append-only audit** + an admin list/export |

## 6. Security (threat model additions)

| # | STRIDE | Threat | Mitigation |
|---|---|---|---|
| T31 | Elevation / Repudiation | orphan account on a leaver (access removed in IAM, still live on the app) | leaver fan-out deactivates at count 0 (SEC-SC1) + reconcile catches any miss |
| T32 | Tampering | a SCIM failure rolls back / loses the governed grant | fail-safe: grant kept, link `error`, reconcile heals — never destructive (SEC-SC2) |
| T33 | Information disclosure | the per-app SCIM token leaks (DB dump) | token is **not** in the DB — config/Vault→ESO secret, least-privilege (SEC-SC3) |
| T34 | Elevation | a hand-created remote account (out-of-band) grants ungoverned access | reconcile deactivates governed-app accounts with no matching active assignment + alerts (AVL-SC1) |
| T35 | Spoofing | provisioning the wrong remote user (duplicate / mismatched) | idempotent create guarded by `externalId` then `userName` lookup (FR-SC-5, invariant) |

## 7. Operational

- **Cadence** — joiner/leaver fan-out is **synchronous-best-effort** on the grant/revoke path (non-fatal);
  the **reconcile** is the hourly backstop (reuses the existing `iam-reconcile` cadence).
- **Config** — `scim_enabled` + `scim_base_url` per app (DB); `SCIM_<SLUG>_TOKEN` / `SCIM_TOKEN` (secret).
  Blank → the app is Authentik-only (no SCIM), so the feature is **opt-in per app** and ships inert.
- **Live verification without the cluster** — a **mock SCIM 2.0 server** (a tiny in-repo fixture / testcontainer
  honoring `/Users` POST+PATCH+GET filter) is the L2/L4 target: grant → remote create, revoke → remote
  deactivate, kill-and-reconcile → heal. SCIM being a standard means the mock is faithful.
- **Prod gate** — Path B/C: full L0–L4 + the **live QA gate** (grant provisions, revoke deprovisions, failed
  push stays pending + reconcile heals, out-of-band drift healed, on the deployed dev) before promotion;
  T31–T35 are security-gate blockers.
