# Observabilité — logs, audit, métriques, traces (OTEL)

> **Artefact SA.** Les quatre plans d'observabilité de ktayl-IAM et leur couche. Complète le
> [NFR register](./nfr-register.md) (OBS-1/OBS-2) et [authentification](./authentication.md)
> (section sécurité des sorties & monitoring).

| Plan | Dispositif | Couche | État |
|---|---|---|---|
| **Logs** | NestJS `Logger` → stdout | app → collecte **Loki/Grafana** | ✅ centralisé (plateforme) |
| **Audit métier** | `AuditService` (Postgres) — chaque mutation / déni (qui/quoi/quand) | app | ✅ |
| **Métriques** | requests open/approved/denied, latence d'octroi, échecs de sync, drift | Prometheus/Grafana | ✅ (OBS-1) |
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

### Câblage déploiement (minicloud-gitops)

Pour **activer** le tracing en dev/prod, renseigner `OTEL_EXPORTER_OTLP_ENDPOINT` dans le déploiement vers
le **collector OTLP de la plateforme** (Tempo), p. ex. `http://<otel-collector>.<ns>.svc:4318` — valeur à
fixer côté gitops (comme pour les autres endpoints plateforme). Rien à changer dans l'app : l'image lit
l'env au démarrage. Vérifier ensuite qu'un appel UI produit un trace reliant `http → pg → authentik`.

> **Portée.** Cet increment couvre les **traces**. Un endpoint `/metrics` applicatif (`prom-client`) reste
> une étape suivante possible (OBS-1 est aujourd'hui servi par les métriques plateforme + l'audit) ; les
> logs sont déjà centralisés (Loki). IDS/IPS + alertes = couche plateforme (Cilium/Hubble, Alertmanager).
