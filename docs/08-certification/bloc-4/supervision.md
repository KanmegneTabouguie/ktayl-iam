---
sidebar_position: 2
title: Supervision & alerte
---

# Système de supervision et d'alerte

> **Livrable Bloc 4 — issue `#28`.** Couvre **C4.1.2** (⛔ éliminatoire). Critères de la grille :
> *le système de supervision est adapté à la typologie du logiciel ; les sondes et leur finalité sont
> explicitées ; les critères de qualité et de performance sont décrits ; le système permet de surveiller
> la disponibilité du logiciel.*

## 1. Typologie du logiciel et ce qu'il faut surveiller

ktayl-IAM est une **API web (NestJS) adossée à une base PostgreSQL**, avec une UI Next.js et une
dépendance au fournisseur d'identité **Authentik** (OIDC). La supervision est donc conçue autour de trois
questions, adaptées à cette typologie :

| Dimension | Question surveillée | Pourquoi c'est critique pour un IAM |
|---|---|---|
| **Disponibilité** | l'API répond-elle ? la base est-elle joignable ? | un IAM indisponible bloque **toute** demande/approbation d'accès |
| **Dépendances vives** | PostgreSQL et Authentik répondent-ils ? | une perte de la base ou du fournisseur d'identité casse l'authentification |
| **Qualité / performance** | latence, taux d'erreur, régressions | garantir un service rapide et fiable |

## 2. Les sondes et leur finalité

### 2.1 Sonde applicative `/health` (dans le code)

Le backend expose un endpoint de santé réel, bâti avec **`@nestjs/terminus`**
(`backend/src/health/health.controller.ts`) :

```ts
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
  ) {}

  @Public()            // pas d'auth : consommé par les sondes de la plateforme
  @Get()
  @HealthCheck()
  check() {
    return this.health.check([() => this.db.pingCheck('database')]);
  }
}
```

| Sonde | Finalité | Comportement |
|---|---|---|
| **Liveness** (`GET /health`) | le processus est-il vivant ? | réponse HTTP 200 si l'API tourne |
| **Readiness** (`GET /health` → `pingCheck('database')`) | l'API peut-elle **servir** ? | **ping réel de PostgreSQL** ; 503 si la base est injoignable |

La sonde est **publique** (décorateur `@Public()`) **par conception** : elle est appelée par
l'orchestrateur (sondes *liveness*/*readiness* Kubernetes) et le système de supervision, qui ne
présentent pas de jeton. Elle n'expose aucune donnée sensible (statut uniquement).

### 2.2 Journalisation structurée

Chaque requête et chaque action de gouvernance (demande, approbation, provisioning) est journalisée ;
le **journal d'audit append-only** (`/admin/audit`) conserve en plus la trace métier *who-has-what*
(cf. [conception Bloc 2](../bloc-2/conception-prototype.md)). Les journaux applicatifs alimentent la
détection d'anomalies (cf. [consignation](./consignation-anomalies.md)).

## 3. Indicateurs, seuils et alerte

Le endpoint `/health` est collecté périodiquement par la couche d'observation de la plateforme
(Prometheus/Grafana/Alertmanager). Les indicateurs et leurs seuils d'alerte :

| Indicateur | Source | Seuil d'alerte | Finalité |
|---|---|---|---|
| **Disponibilité** (sonde up/down) | `GET /health` | échec **2 fois consécutives** | détecter une panne de l'API ou de la base |
| **Readiness base** | `pingCheck('database')` → 503 | tout 503 | détecter une perte de PostgreSQL |
| **Latence** (p95 des requêtes) | métriques HTTP | p95 **> 1 s** sur 5 min | détecter une dégradation de performance |
| **Taux d'erreur** (5xx) | métriques HTTP | **> 2 %** sur 5 min | détecter une régression en production |

Une alerte franchie notifie l'équipe (canal d'exploitation) ; la procédure qui suit est décrite dans la
[consignation d'anomalie](./consignation-anomalies.md).

## 4. Critères de qualité et de performance

| Critère | Mesure | Cible |
|---|---|---|
| Disponibilité | sonde `/health` | surveillance continue, alerte sur 2 échecs |
| Performance | latence p95 | < 1 s |
| Fiabilité | taux de 5xx | < 2 % |
| Intégrité des dépendances | readiness (ping DB) | base joignable en permanence |

Ces critères complètent les critères de **qualité du code** appliqués en amont par la CI (lint, build,
couverture de tests — cf. [CI/CD](../bloc-2/ci-cd-protocol.md)).

## 5. Couverture de la compétence C4.1.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Système adapté à la typologie du logiciel | §1 (API web + base + IdP) |
| Sondes et leur finalité explicitées | §2 (`/health` liveness + readiness/ping DB, code réel) |
| Critères de qualité et de performance décrits | §3 + §4 (latence p95, taux d'erreur, disponibilité) |
| Permet de surveiller la disponibilité | §2–§3 (sonde continue + alerte sur échec) |
