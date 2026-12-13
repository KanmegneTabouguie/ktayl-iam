# Network hardening — IAM backend ingress safelist (durcissement #5)

> **⚠️ KUBERNETES-ONLY — N/A on the current deployment target.** ktayl-IAM now runs as a **tenant of the
> `shared-infra` Docker Compose stack** (VPS Oracle + dev Mac), **not** Kubernetes. `NetworkPolicy` is a k8s
> concept, so this artifact is **not applied today**. On Compose, the equivalent "private-API safelist" is:
> **Docker networks** (segmentation) + **Traefik** (hostname ingress) + the **ufw + DOCKER-USER firewall**
> (Ansible `firewall_docker`, drops public inbound) + **Cloudflare Access** (tunnel, zero inbound ports).
> Keep this file as the **ready-to-use policy IF ktayl-IAM ever moves (back) to k8s** — do not try to apply
> it to the Compose stack.

`netpol-iam-backend-ingress.yaml` is the k8s **source artifact** for "private APIs only reachable from
safe-listed sources": a **default-deny ingress** on the IAM backend namespace + an explicit allowlist of the
only legitimate callers.

| Caller | Allowed because |
|---|---|
| `ingress-nginx` ns | human UI + OIDC SSO callback traffic (routed through the Ingress) |
| `automation` ns, pod `app=n8n` | the M2M writeback `POST /api/collaborators/:id/hr-worker-ref` (also `X-IAM-Service-Key` guarded at L7) |
| same namespace (`ktayl-iam`) | the Next.js BFF pod -> backend, in-cluster |
| `monitoring` ns | Prometheus scraping `GET /api/metrics` (OBS-1) |

Everything else is dropped at L3/L4 — defence in depth on top of the app-level auth
(Authentik SSO/session, `@AdminOnly`, `@RequireScope`, service-key).

## IF ktayl-IAM runs on k8s (not the current target)
Before applying on a future k8s target:

1. Set `podSelector` to the live backend Deployment's selector label (placeholder `app=ktayl-iam-backend`).
2. Set the container port (placeholder `3000`).
3. Duplicate the policies for the prod namespace.
4. **Verify on dev first** that the UI + SSO login + the n8n writeback all still work, THEN enable on prod.

## Why not an app-level IP allowlist?
The architecture is "identity is the perimeter" (BYOD / zero-trust — see `project-governance.md`): access is
already bounded by SSO + Cloudflare Access + the host firewall, so an in-app CIDR safelist would be the wrong
layer. On the Compose/VPS target, source-bounding is the ufw + DOCKER-USER firewall + the Cloudflare tunnel.
