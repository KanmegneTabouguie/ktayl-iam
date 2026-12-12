# PRD — SCIM Provisioning to Business Apps (IGA-04)

> **BMAD artefact — EPIC PRD.** The product contract for pushing joiner/leaver provisioning out to the
> business applications over **SCIM 2.0**, from the custom-built access-governance platform. Elaborates the
> epic **IGA-04** (board #17) + [ADR-023](../02-architecture/adr/000-index.md#adr-023). **Status: DRAFT for review.**

## 1. Problem & goal

Access is governed end-to-end *up to Authentik*: a dual-approved assignment (ADR-007) is provisioned as an
**Authentik group membership** (IGA-01) and removed on leave (ADR-014). But that only enforces **SSO/login**.
An application that does **not** read identity from Authentik at every call — anything with its **own user
table** (a classic business app: a CRM, a claims tool, a BI seat) — never learns that a joiner arrived or a
leaver left. Today that "last mile" is **manual** (an admin creates/disables the account by hand) → the
well-known gaps: **orphan accounts** on leavers (the #1 audit / DORA / ISO-27001 finding) and slow,
error-prone joiner onboarding.

**Goal:** close the last mile. When a governed assignment makes a user entitled to a **SCIM-capable**
business app, the platform **automatically provisions** a user account on that app over **SCIM 2.0**; when the
user loses all access to that app (revoke / recertification / leaver), the platform **automatically
deprovisions** (deactivates) the remote account. The fan-out is **idempotent**, **fail-safe** (a failed push
never loses the grant), and **reconciled** (a scheduled job heals out-of-band drift). Every push is audit
evidence.

## 2. Core concept (the governance brain is the SCIM client)

```
governed assignment (active)                         business app (SCIM 2.0 endpoint)
        │ role.application is SCIM-enabled                    │
        ▼                                                     ▼
   ktayl-iam  ──POST /Users (create) / PATCH active:true──►  remote account provisioned
        │ records the external id (scim_link)                │
   lose all access to that app ──PATCH active:false────────► remote account DEACTIVATED (leaver)
        │ failed push → pending + error (grant kept)         │
        └── scheduled reconcile: expected vs remote ────────► create missing / deactivate extra + alert
```

- **ktayl-iam is the SCIM *client*** (it pushes). The governance decisions, the provisioning state, the
  evidence and the reconcile all stay in the IGA brain — Authentik stays the SSO/enforcement layer; it is
  *not* the thing talking SCIM to the apps (see ADR-023, *rejected: Authentik-SCIM-provider orchestration*).
- **Per-app connector:** an `application` is SCIM-enabled by a base URL + a bearer token (config/secret).
  Apps with no SCIM endpoint are simply not enabled — they stay Authentik-group-only (no regression).
- **Membership-driven, not request-driven:** a user is provisioned on an app while they hold **≥ 1 active
  assignment** to **any** role of that app, and deactivated when that count hits **0** (so revoking one of two
  roles does not orphan, and losing the last one deprovisions).
- **Deactivate, never hard-delete** (SCIM best practice / auditability): a leaver's remote account is set
  `active:false`, not destroyed.

## 3. In scope (epic)

| # | Capability |
|---|---|
| Per-app SCIM connector | an `application` carries a SCIM base URL + token; blank → not enabled (Authentik-only) |
| SCIM 2.0 client | create / deactivate / find a remote user (`/Users`, standard core schema), idempotent via external id |
| Joiner fan-out | first active assignment to a SCIM app → create (or re-activate) the remote account, store its external id |
| Leaver fan-out | losing the **last** active access to a SCIM app → deactivate the remote account |
| Fail-safe + idempotent | a failed push marks the link pending/error (grant kept); re-runs make no duplicate remote users |
| Reconciliation | a scheduled job compares expected vs remote, heals missing/extra accounts, alerts on drift |
| Evidence | every provision / deprovision / reconcile is audit-logged + exportable (orphan-account closure) |
| Admin UI | per-app connector config + a provisioning-status view (who is provisioned where, errors) |

## 4. Out of scope (this epic)

- **SCIM *server*** (ktayl-iam exposing a `/scim/v2` endpoint for an upstream IdP/HR to push *into* it) — the
  SoR is ERPNext HR via the existing lifecycle (ADR-012/014), not an inbound SCIM feed. This epic is the
  **outbound** direction (ktayl-iam → apps).
- **SCIM Groups / entitlement push** (mirroring each role as a remote SCIM `Group` and syncing memberships) —
  the first slice provisions the **user account** and drives it from governed membership; pushing fine-grained
  remote groups is a later addition, not the core.
- **Non-SCIM connectors** (bespoke REST, LDAP, CSV, DB) — only apps that speak **SCIM 2.0** are in scope;
  others stay manual or get a connector later.
- **Authentik's own SCIM providers** — rejected as the mechanism (ADR-023): it depends on the Authentik API
  token and moves provisioning logic out of the governed platform.

## 5. Functional requirements

- **FR-SC-1** An `application` can be **SCIM-enabled** by a **base URL** + a **bearer token**; blank/absent →
  the app is not SCIM-provisioned (Authentik-group-only, no change).
- **FR-SC-2** The platform keeps a **`scim_link`** per (application, user): the **remote external id**, a
  status (`active` / `deprovisioned` / `error`), last-synced, last-error — the connector state that makes
  pushes **idempotent** (patch/deactivate the right remote resource) and reconcile possible.
- **FR-SC-3** **Joiner fan-out:** when a user gains their **first** active assignment to any role of a
  SCIM-enabled app, the platform **creates** the remote account (or re-activates an existing one found by
  `userName`), stores its external id, audits `scim.provisioned`.
- **FR-SC-4** **Leaver fan-out:** when a user’s active-assignment count to a SCIM-enabled app drops to **0**
  (revoke / recertification auto-revoke / leaver), the platform **deactivates** (`active:false`) the remote
  account, marks the link `deprovisioned`, audits `scim.deprovisioned`.
- **FR-SC-5** **Idempotent:** re-provisioning an already-active user makes no duplicate (create is guarded by
  the stored external id / a `userName` lookup); re-deactivating is a no-op.
- **FR-SC-6** **Fail-safe:** a failed SCIM call **never** rolls back the governed grant — the link is marked
  `error` with the message (the grant stays active) and the **reconcile** re-applies it (mirrors the existing
  Authentik `markPending` behaviour, AVL-3).
- **FR-SC-7** **Reconciliation (scheduled):** a job computes, per SCIM app, the **expected** active user set
  (users with ≥ 1 active assignment to the app) vs the **remote** set → creates missing, deactivates extra,
  alerts on drift; idempotent.
- **FR-SC-8** Every provision / deprovision / reconcile action is **audit-logged** (actor `system`, app, user,
  external id, outcome) and exportable.

## 6. Non-functional (control / audit dominates)

| ID | NFR | Target |
|---|---|---|
| SEC-SC1 | No orphan accounts | losing the last access to a SCIM app deactivates the remote account (closes the orphan finding) |
| SEC-SC2 | Fail-safe, never fail-loud-destructive | a failed push keeps the grant + marks the link `error`; reconcile heals — a push error never deletes governed state |
| SEC-SC3 | Least-privilege connector token | the per-app SCIM token is a secret (config/Vault→ESO), scoped to user provisioning on that app |
| AVL-SC1 | Self-healing | out-of-band drift (hand-edited remote account) is detected + healed by the scheduled reconcile |
| AUD-SC1 | Full provisioning trail | who was provisioned/deprovisioned where, when, with what external id — immutable + exportable |

## 7. Compliance

- **DORA / ISO 27001 (A.5.18 access provisioning + A.8.x) / Solvency-II** — **timely deprovisioning** and
  **no orphan accounts** on downstream apps is a named control and a recurring audit finding; automated
  SCIM joiner/leaver fan-out with a reconcile + an audit trail is strong, demonstrable evidence.
- **RNCP** — a portfolio-grade integration capability (a standards-based SCIM 2.0 client) built on the
  existing provision/revoke/reconcile core.

## 8. Technology (reuse-first)

**No new stack.** SCIM 2.0 is plain HTTP + JSON over the existing fetch/client pattern (mirror
`AuthentikClient`). Adds SCIM fields to the `application` entity + a **`scim_link`** state entity, a
**`ScimClient`** (SCIM 2.0 `/Users` core schema), and a **`ScimService`** fan-out hooked into the existing
`provision` / `revoke` paths + the **reconcile** (ADR-014 sweep) pattern. Reuses the **append-only audit**,
the **assignment** model, and the **config-gated-then-pending** discipline (`AuthentikClient.configured`).
Per-app base URL + token are **config/secret** (`SCIM_*`, Vault→ESO in prod). Live-verifiable against a
**mock SCIM 2.0 server** without the cluster.

## 9. Success metrics

A user’s first active assignment to a SCIM-enabled app automatically creates the remote account (external id
recorded); losing the last access deactivates it; a failed push keeps the grant and the reconcile re-applies;
a hand-created/left-behind remote account is detected + healed; every action is in the audit export. No manual
account creation/disable on SCIM-enabled apps.

## 10. Dependencies

The `assignment` + `application` + `role` model · the existing **`provision` / `revoke`** hooks + the
**reconcile** sweep (`SyncService`, ADR-014) · the **append-only audit** · the leaver/recertification revoke
paths (ADR-014 / IGA-03) that trigger deprovision · [ADR-023](../02-architecture/adr/000-index.md#adr-023).
