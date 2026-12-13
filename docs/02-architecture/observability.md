# Observabilité — logs, audit, métriques, traces (OTEL)

> **Artefact SA.** Les quatre plans d'observabilité de ktayl-IAM et leur couche. Complète le
> [NFR register](./nfr-register.md) (OBS-1/OBS-2) et [authentification](./authentication.md)
> (section sécurité des sorties & monitoring).

| Plan | Dispositif | Couche | État |
|---|---|---|---|
| **Logs** | NestJS `Logger` → stdout | app → collecte **Loki/Grafana** | ✅ centralisé (plateforme) |
| **Audit métier** | `AuditService` (Postgres) — chaque mutation / déni (qui/quoi/quand) | app | ✅ |
| **Métriques** | endpoint `/api/metrics` **applicatif** (`prom-client`) : durée + total HTTP + métriques Node/process par défaut | app → Prometheus/Grafana | ✅ **ajouté** (OBS-1) |
| **Traces distribuées** | **OpenTelemetry** auto-instrumenté → OTLP → collector (Tempo) | app | ✅ **ajouté** (OBS-2) |

## Tracing OTEL (OBS-2)

**Ce que ça trace.** Auto-instrumentation Node (`@opentelemetry/auto-instrumentations-node`) : requêtes HTTP
entrantes (Express/Nest), requêtes **Postgres** (`pg`/TypeORM), et appels **sortants** (`fetch`/http →
Authentik, ERPNext, le webhook n8n). Un trace relie donc une requête utilisateur jusqu'à ses effets de bord
inter-services — exactement le « où est passé le temps / où a cassé la chaîne ».

**Chargement.** L'instrumentation doit hooker les modules **avant** l'app → chargée via
`node --import ./dist/instrumentation.js dist/main.js` (ESM, Node 22). Code :
- `src/otel.ts` — **builder pur** `buildSdk(env)` (testé en unité), retourne un `NodeSDK` ou `null`.
- `src/instrumentation.ts` — point d'entrée `--import` : démarre le SDK + `shutdown` propre sur SIGTERM/SIGINT.

**Fail-closed / no-op.** Si `OTEL_EXPORTER_OTLP_ENDPOINT` est **vide**, le SDK n'est pas démarré et l'app
tourne à l'identique (même discipline que le consumer NATS). Aucun collector requis en dev/test.

### Configuration (env)

| Var | Rôle | Défaut |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | base OTLP/HTTP du collector (l'exporter poste sur `<endpoint>/v1/traces`) | *(vide → tracing off)* |
| `OTEL_SERVICE_NAME` | nom du service dans les traces | `ktayl-iam` |

### Câblage déploiement (overlay souverain Gitea)

Pour **activer** le tracing en dev/prod, renseigner `OTEL_EXPORTER_OTLP_ENDPOINT` dans le déploiement vers
le **collector OTLP** (Tempo), p. ex. `http://<otel-collector>.<ns>.svc:4318`. ktayl-iam est **souverain**
(migration Gitea) : le déploiement vit dans l'**overlay Gitea** (celui qui *pulls from Gitea* — cf.
`.gitlab-ci.yml`), **pas** dans `minicloud-gitops`. Rien à changer dans l'app : l'image lit l'env au
démarrage. Vérifier ensuite qu'un appel UI produit un trace reliant `http → pg → authentik`.

## Métriques applicatives (OBS-1)

Endpoint **`GET /api/metrics`** au format Prometheus (`prom-client`) — `@Public` (scrape machine, pas de
session), **exclu de l'OpenAPI** (surface ops, pas une API produit). Expose :
- `http_request_duration_seconds` (histogram) + `http_requests_total` (counter), labellisés
  `method` / `handler` / `status`. **Le `handler` est `Controller.méthode`, jamais l'URL** → aucune
  cardinalité explosive ni fuite d'id (matricule/UUID) dans un label.
- les métriques Node/process par défaut (`process_*`, `nodejs_*`).

Alimenté par un **interceptor global** (`MetricsInterceptor`) qui chronométre chaque requête. Côté réseau,
le scrape suppose que la **ns `monitoring` est dans l'allowlist** de la NetworkPolicy (règle #5 ajoutée dans
`integration/network/`). Un `ServiceMonitor`/scrape-config pointe sur le path `/api/metrics`.

> **Portée.** Logs centralisés (Loki), **métriques app** (`/api/metrics`, OBS-1) et **traces** (OTEL, OBS-2)
> sont désormais couverts. IDS/IPS + alertes = couche plateforme (Cilium/Hubble, Alertmanager).
