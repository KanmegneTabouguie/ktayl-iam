# n8n integration — external collaborator → Odoo non-payroll HR worker (ADR-028 / ADR-012 / ADR-013)

> **HR source = Odoo** (ADR-028, 2026-12). Odoo replaced ERPNext as the authoritative HR system; n8n now
> writes an Odoo `hr.employee` (JSON-RPC) instead of an ERPNext `Employee` (REST). The ERPNext-era wiring
> below is kept as **historical** (old minicloud cluster); the Odoo path is **to re-verify live at go-live on
> the shared-infra VPS** (L5 QA gate — tests mock, prod uses the real Odoo).

When an external collaborator is **provisioned**, IAM emits `external_collaborator.onboarded` two ways
(both best-effort, neither fails provisioning):
1. **NATS** JetStream `IAM_EVENTS` (subject `iam.external_collaborator.onboarded`) — durable log.
2. **n8n webhook POST** to `N8N_ONBOARD_WEBHOOK_URL`, HMAC-signed (`IAM-Signature`) — **the actual trigger**
   (n8n is webhook-native; it cannot consume NATS — ADR-013).

n8n creates the matching **non-payroll Odoo `hr.employee`** and **binds the id back** to IAM. IAM never writes
Odoo (ADR-009); n8n is the only Odoo HR writer.

## Event payload (what the webhook receives)
```json
{
  "idempotencyKey": "<collaborator uuid>",
  "event": "external_collaborator.onboarded",
  "collaboratorId": "<collaborator uuid>",
  "username": "ext-acme-jdoe",
  "displayName": "Jane Doe (Acme)",
  "email": "jane@acme.example",
  "engagementType": "Prestataire",     // firm set → Prestataire, blank → Freelance
  "firm": "Acme Consulting (ESN)",     // null for a freelance
  "sponsorMatricule": "100006",
  "endDate": "2027-02-17"              // engagement end (= access expiry), null if open
}
```
Body is signed; verify `IAM-Signature` = `HMAC_SHA256(JSON.stringify(body), HR_LIFECYCLE_SIGNING_KEY)`.

## Workflow (nodes in order) — Odoo JSON-RPC
1. **Webhook** (POST, path `iam-collaborator-onboarded`).
2. **Verify signature** (Code node): recompute the HMAC over the body; `!==` header → stop.
3. **Odoo upsert `hr.employee`** (JSON-RPC `/jsonrpc`, idempotent on `x_iam_collaborator_id` == `idempotencyKey`):
   - **authenticate** → `common.authenticate(db, username, apiKey)` → `uid`.
   - **lookup** → `object.execute_kw(db, uid, apiKey, 'hr.employee', 'search_read', [[['x_iam_collaborator_id','=',idempotencyKey]]], {fields:['id'], limit:1})`.
   - if none → **create** → `object.execute_kw(..., 'hr.employee', 'create', [[{ name, work_email, job_title, x_iam_collaborator_id }]])`.
   - **No contract / no payslip** → the worker can never enter payroll (the Odoo equivalent of "no Salary Structure").
     `job_title` carries the engagement + firm (e.g. `Prestataire @ Acme`).
4. **Bind back to IAM** (HTTP Request):
   - `POST {iamCallbackBaseUrl}/api/collaborators/{{collaboratorId}}/hr-worker-ref`
   - headers: `X-IAM-Service-Key: <IAM_SERVICE_KEY>`
   - body: `{"hrWorkerRef": "odoo-hr-employee-{{id}}"}`
5. **Notify** (optional) — Matrix/email to IT/HR.

> **Odoo prereq:** a custom field **`x_iam_collaborator_id`** on `hr.employee` (the idempotency key — the direct
> equivalent of ERPNext's `custom_iam_collaborator_id`). Add it via Studio or a tiny custom module. Override the
> field name with `ODOO_IAM_REF_FIELD` if you use another. The firm/engagement live in the stock `job_title`
> (no custom field needed for those).

## Wiring (shared-infra target)
- **Odoo** — a service user + **API key** (Settings → Users → API Keys, Odoo ≥14); the custom field
  `x_iam_collaborator_id` on `hr.employee`.
- **n8n env** — `ODOO_URL` (`http://odoo:8069` on `shared-infra-net`, or `https://erp.kanmegne.com`), `ODOO_DB`
  (`odoo`), `ODOO_USERNAME`, `ODOO_API_KEY`, `IAM_SERVICE_KEY`, `HR_LIFECYCLE_SIGNING_KEY` (shared with IAM).
- **IAM env** — `N8N_ONBOARD_WEBHOOK_URL`, `IAM_CALLBACK_BASE_URL`, `IAM_SERVICE_KEY`, `HR_LIFECYCLE_SIGNING_KEY`.
- **Import** `external-collaborator-onboarding.workflow.json` into the shared n8n + set it **active**.
- **Go-live check (L5):** fire one `onboarded` event → an Odoo `hr.employee` is created (idempotent on re-fire)
  → `hrWorkerRef` bound back into IAM. This is the real-system verification (tests mock; prod uses real Odoo).

### Reusable gotchas
- **Use a Code node with `this.helpers.httpRequest`**, not templated HTTP-Request nodes — expressions in
  `jsonBody`/headers are fragile. The committed `*.workflow.json` is the Code-node version.
- **The IAM collaborator id must be a valid UUID** (`ParseUUIDPipe`) — a hand-made test id with a bad version
  nibble `400`s the writeback.
- **Odoo `create` returns the new integer id** (not an `HR-EMP-xxxxx` name like ERPNext) → `hrWorkerRef` is
  `odoo-hr-employee-<id>`.
- **HMAC** — the Code node recomputes `HMAC-SHA256(JSON.stringify(body), HR_LIFECYCLE_SIGNING_KEY)` and compares
  the `IAM-Signature` header (IAM signs with `JSON.stringify`, not canonicalJson, so n8n reproduces the bytes).

---

### Historical — ERPNext era (old minicloud cluster, 2026-11-20, superseded by ADR-028)
The original integration created an **ERPNext `Employee`** (REST, `token api_key:api_secret`, custom fields
`custom_iam_collaborator_id` + `custom_agency_or_firm`, no Salary Structure), reached via the
`erp.devandre.sbs` ingress with the minicloud CA, wired through gitops #2322 and QA-verified on the old dev
cluster. That cluster/ERPNext is retired; the above Odoo/shared-infra path replaces it.
