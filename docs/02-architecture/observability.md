# Observabilité — logs, audit, métriques, traces (OTEL)

> **Artefact SA.** Les quatre plans d'observabilité de ktayl-IAM et leur couche. Complète le
> [NFR register](./nfr-register.md) (OBS-1/OBS-2) et [authentification](./authentication.md)
> (section sécurité des sorties & monitoring).
>
> **Cible de déploiement (2026-12) :** ktayl-IAM est un **tenant** du stack **`shared-infra`** (Docker
> Compose, VPS Oracle Always-Free + dev local Mac) — **pas** k8s, **pas** minicloud-gitops/Gitea. Le backend
> télémétrie commun est **Grafana Cloud**, via le **collecteur OTel partagé** de shared-infra.

| Plan | Dispositif | Backend | État |
|---|---|---|---|
| **Logs** | NestJS `Logger` → stdout (Docker `json-file`) | → collecteur OTel shared-infra → **Grafana Cloud** | ✅ |
| **Audit métier** | `AuditService` (Postgres) — chaque mutation / déni (qui/quoi/quand) | Postgres (app) | ✅ |
| **Métriques** | endpoint `/api/metrics` **applicatif** (`prom-client`) : durée + total HTTP + défauts Node/process | → Grafana Cloud (via le collecteur OTel / scrape) | ✅ **ajouté** (OBS-1) |
| **Traces distribuées** | **OpenTelemetry** auto-instrumenté → OTLP → collecteur shared-infra | → **Grafana Cloud** | ✅ **ajouté** (OBS-2) |

## Tracing OTEL (OBS-2)

**Ce que ça trace.** Auto-instrumentation Node (`@opentelemetry/auto-instrumentations-node`) : requêtes HTTP
entrantes (Express/Nest), requêtes **Postgres** (`pg`/TypeORM), et appels **sortants** (`fetch`/http →
Authentik, **Odoo HR**, le webhook n8n). Un trace relie donc une requête utilisateur jusqu'à ses effets de
bord inter-services — exactement le « où est passé le temps / où a cassé la chaîne ».

**Chargement.** L'instrumentation doit hooker les modules **avant** l'app → chargée via
`node --import ./dist/instrumentation.js dist/main.js` (ESM, Node 22). Code :
- `src/otel.ts` — **builder pur** `buildSdk(env)` (testé en unité), retourne un `NodeSDK` ou `null`.
- `src/instrumentation.ts` — point d'entrée `--import` : démarre le SDK + `shutdown` propre sur SIGTERM/SIGINT.

**Fail-closed / no-op.** Si `OTEL_EXPORTER_OTLP_ENDPOINT` est **vide**, le SDK n'est pas démarré et l'app
tourne à l'identique (même discipline que le consumer NATS). Aucun collecteur requis en dev/test.

### Configuration (env)

| Var | Rôle | Valeur sur shared-infra |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | base OTLP/HTTP du collecteur (l'exporter poste sur `<endpoint>/v1/traces`) | **`http://otel-collector:4318`** (service Compose `otel-collector`, réseau `shared-infra-net`) |
| `OTEL_SERVICE_NAME` | nom du service dans les traces | `ktayl-iam` |

### Câblage déploiement (shared-infra — Docker Compose / VPS)

Le **collecteur OTel existe déjà** dans shared-infra (service `otel-collector`, OTLP **:4318** HTTP / **:4317**
gRPC → **Grafana Cloud**, `otel/config.yaml`). Activer le tracing = **pointer l'env** du service ktayl-IAM
vers lui, rien de plus :

1. Le service ktayl-IAM rejoint le réseau Docker **`shared-infra-net`**.
2. `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318` (dans l'env du service / `.env` du stack ;
   secrets prod via `.env.prod.sops`).
3. Rien à changer dans l'image : elle lit l'env au boot. Vérifier qu'un appel UI produit un trace reliant
   `http → pg → authentik` dans Grafana Cloud.

> Pas de collecteur à provisionner, pas de Tempo self-hosted, pas de DNS k8s (`*.svc`) — c'est un **nom de
> service Compose** sur le réseau partagé, et la destination est **Grafana Cloud** (le collecteur réexporte).

## Métriques applicatives (OBS-1)

Endpoint **`GET /api/metrics`** au format Prometheus (`prom-client`) — `@Public` (scrape machine, pas de
session), **exclu de l'OpenAPI** (surface ops, pas une API produit). Expose :
- `http_request_duration_seconds` (histogram) + `http_requests_total` (counter), labellisés
  `method` / `handler` / `status`. **Le `handler` est `Controller.méthode`, jamais l'URL** → aucune
  cardinalité explosive ni fuite d'id (matricule/UUID) dans un label.
- les métriques Node/process par défaut (`process_*`, `nodejs_*`).

Alimenté par un **interceptor global** (`MetricsInterceptor`) qui chronométre chaque requête. **Collecte sur
shared-infra (Compose) :** le collecteur OTel (ou un scrape Prometheus/Grafana-Agent sur `shared-infra-net`)
lit `/api/metrics` → Grafana Cloud. **Pas de `ServiceMonitor` ni de NetworkPolicy** (concepts k8s) sur cette
cible — voir la note ci-dessous.

> **Isolation réseau sur Docker Compose (≠ k8s).** La `NetworkPolicy` livrée dans `integration/network/` est
> **k8s-only → N/A sur la cible Compose actuelle**. Elle reste valable *si* ktayl-IAM repasse un jour sur k8s.
> Sur le VPS, l'isolation se fait par : **réseaux Docker** (segmentation), **Traefik** (ingress par hostname),
> le **firewall ufw + DOCKER-USER** (Ansible `firewall_docker`, drop inbound public) et **Cloudflare Access**
> (tunnel, zéro port entrant). C'est la couche équivalente au « private-API safelist ».

> **Portée.** Logs (stdout → OTel → Grafana Cloud), **métriques app** (`/api/metrics`, OBS-1) et **traces**
> (OTEL, OBS-2) couverts. Alertes = Grafana Cloud. « IDS/IPS » = firewall box + Cloudflare Access (pas de
> Cilium/Hubble : ce n'est plus la plateforme k8s).
