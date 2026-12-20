# Deploy — ktayl-iam (prod, Contabo box, tenant of shared-infra)

ktayl-iam deploys **itself** (independent pipeline): its CI builds the image, this `deploy/` owns the
compose + the SSH deploy workflow. It only **joins** the shared `shared-infra-net` and consumes the shared
services (postgres · authentik · otel-collector · odoo · nats · n8n) — it never edits the shared-infra repo.

- **Backend** → the box (this compose). **Frontend** → Vercel.
- **Image** → `ghcr.io/kanmegnetabouguie/ktayl-iam-backend:<sha|latest>` (built by `.github/workflows/ci.yml`).
- **Route** → `https://iam.kanmegne.com` via a **file-provider** entry in shared-infra
  (`traefik/dynamic.prod/ktayl-iam.yml`). (Traefik v3.5 can't negotiate the hardened box daemon's Docker
  provider, so label self-registration isn't usable; the deploy pipeline stays decoupled regardless.)
- **Deploy** → `.github/workflows/deploy.yml` SSHes the box: copy compose → `pull` → `up -d` → **health gate**.
  Auto-deploys on merge to `main` (after CI passes), and also on a published Release or manual dispatch.

## One-time prerequisites (on/for the box)

1. **ghcr pull** — make the package public, **or** `docker login ghcr.io` once on the box (a `read:packages` PAT).
2. **Postgres DB + role** (shared PG): in the shared-infra repo on the box →
   `./scripts/new-project-db.sh ktayl_iam <strong-password>` (idempotent). Put that password in `.env.prod`.
3. **Authentik OIDC app** — run the ak-shell helper (mirrors an existing provider; prints the creds):
   `docker exec -i shared-authentik-server ak shell < deploy/authentik-ktayl-iam.py`
   → creates app+provider **`ktayl-iam`** (redirect `https://iam.kanmegne.com/api/auth/callback`, scopes
   `openid profile email groups`). Paste the printed `KTAYL_IAM_OIDC_CLIENT_ID/SECRET` into `.env.prod`,
   then grant the app's group access in the UI.
4. **Odoo (ADR-028)** — a service-user **API key** (Settings → Users → API Keys) + a custom field
   **`x_iam_collaborator_id`** on `hr.employee`; confirm the matricule lives in `identification_id`
   (else set `KTAYL_IAM_ODOO_MATRICULE_FIELD`). Enable the `hr` profile so `odoo` is up.
5. **NATS** — enable the `nats` profile + run `shared-infra/scripts/nats-hr-bootstrap.sh` (creates
   `HR_LIFECYCLE`, which the `ktayl-iam-joiner` consumer subscribes to).
6. **DNS + tunnel** — add `iam.kanmegne.com` to the Cloudflare Tunnel ingress + DNS
   (`shared-infra/terraform/cloudflare-tunnel.tf`) → `traefik:80`.
7. **Secrets** — copy `deploy/.env.prod.example` → `~/ktayl-iam/.env.prod` on the box and fill it
   (manage with sops). `HR_LIFECYCLE_SIGNING_KEY` **must match** the HR producer's key.
8. **GitHub repo secrets** for the deploy workflow: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`
   (+ optional var `DEPLOY_PATH`, default `~/ktayl-iam`).

## Deploy

- **Continuous (merge to main):** a PR merged to `main` → `ci.yml` builds + pushes `:<sha>` → on CI success,
  `deploy.yml` fires (`workflow_run`) and rolls that exact `:<sha>` forward. No release needed. The
  `workflow_run` trigger deploys only CI runs that **passed** on a **push** to main (PR CI runs never deploy).
- **Release:** publish a GitHub Release → `deploy.yml` rolls the released commit's `:<sha>`.
- **Manual:** Actions → *Deploy (prod)* → Run (optional tag), **or** on the box:
  ```bash
  cd ~/ktayl-iam
  docker compose -f docker-compose.prod.yml --env-file .env.prod pull
  docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
  ```

Every path ends with a **post-deploy health gate + auto-rollback**: the pipeline polls `GET /api/health`
(terminus — 200 + `{"status":"ok"}` only when the app is up *and* the DB ping succeeds) for ~90s. If the new
image never goes healthy, the job **auto-rolls back** to the image tag that was running before the roll
(captured up-front), re-checks its health, and **still fails** (red run) — a bad deploy always signals even
when service is restored. If there is no distinct previous image (first-ever deploy) or the rollback is also
unhealthy, it leaves prod as-is, dumps `compose ps` + the last 100 backend log lines, and fails for manual
intervention.

## Live verification (L5 — the real-system check mocks can't do)

```bash
# 1. health + migrations ran
docker logs ktayl-iam-backend --tail 50
# 2. API reachable through the tunnel + secure cookie (expect 302 → Authentik)
curl -sI https://iam.kanmegne.com/api/auth/login
# 3. OTEL — do a request, then confirm a trace in Grafana Cloud (service.name=ktayl-iam) linking http→pg→authentik
# 4. metrics exposed
docker exec ktayl-iam-backend wget -qO- http://localhost:3000/api/metrics | head
# 5. Odoo manager resolve (ADR-028) — seed an hr.employee + manager (parent_id, identification_id=matricule),
#    file a request for that matricule, confirm the manager leg resolves to the manager's matricule (not the fallback)
# 6. n8n onboarding — provision an external collaborator → an Odoo hr.employee is created (idempotent) + hrWorkerRef bound back
```
A blocker on any of 1–6 gates the go-live. Tests mock; prod uses the real Odoo/Authentik/NATS.
