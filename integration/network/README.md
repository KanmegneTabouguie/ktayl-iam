# Network hardening — IAM backend ingress safelist (durcissement #5)

`netpol-iam-backend-ingress.yaml` is the **source artifact** for "private APIs only reachable from
safe-listed sources", expressed the Kubernetes way: a **default-deny ingress** on the IAM backend
namespace + an explicit allowlist of the only legitimate callers.

| Caller | Allowed because |
|---|---|
| `ingress-nginx` ns | human UI + OIDC SSO callback traffic (routed through the Ingress) |
| `automation` ns, pod `app=n8n` | the M2M writeback `POST /api/collaborators/:id/hr-worker-ref` (also `X-IAM-Service-Key` guarded at L7) |
| same namespace (`ktayl-iam`) | the Next.js BFF pod -> backend, in-cluster |
| `monitoring` ns | Prometheus scraping `GET /api/metrics` (OBS-1) |

Everything else is dropped at L3/L4 — defence in depth on top of the app-level auth
(Authentik SSO/session, `@AdminOnly`, `@RequireScope`, service-key).

## Apply (in the sovereign Gitea deployment overlay, NOT from this repo)
ktayl-iam is sovereign (Gitea migration) → this network policy belongs in the **Gitea deployment overlay**
(the dev/prod overlay that pulls the image from Gitea, cf. `.gitlab-ci.yml`), **not** `minicloud-gitops`.
Before applying:

1. Set `podSelector` to the live backend Deployment's selector label (placeholder `app=ktayl-iam-backend`).
2. Set the container port (placeholder `3000`).
3. Duplicate the four policies for `ktayl-iam-prod` (prod namespace).
4. **Verify on dev first** that the UI + SSO login + the n8n writeback all still work, THEN enable on prod.

## Why not an app-level IP allowlist?
The architecture is "identity is the perimeter" (BYOD / zero-trust — see `project-governance.md`): access is
already bounded by SSO + Tailscale/Cloudflare + NetworkPolicies, so an in-app CIDR safelist would be the wrong
layer. If a path ever becomes genuinely internet-exposed and must be IP-bound, use the ingress-nginx
`whitelist-source-range` annotation on a dedicated Ingress path (L7) in addition to this policy.
