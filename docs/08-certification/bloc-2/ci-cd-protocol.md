---
sidebar_position: 6
title: Protocole CI/CD
---

# Protocole d'intégration & de déploiement continus

> **Livrable Bloc 2 — issue `#8`.** Couvre **C2.1.1** (environnements de déploiement/test + suivi
> perf/qualité) et **C2.1.2** (intégration continue). Critères de la grille : *protocole CI/CD explicité,
> environnement de dev détaillé, séquences définies, critères qualité/perf répondant aux exigences*.

## 1. Environnement de développement

| Composant | Outil |
|---|---|
| Langage / compilation | **TypeScript** (`tsc` — build NestJS & Next.js) |
| Runtime | **Node.js 22** |
| API | **NestJS** (modular monolith) |
| UI | **Next.js** (App Router) |
| Base de données | **PostgreSQL** (TypeORM + migrations versionnées) |
| Gestion de sources | **Git / GitHub** (trunk : `main`) |
| Tests | **Vitest** (+ `coverage-v8`, `jest-axe`) |
| Lint / format | **ESLint** (clean-code floor) + Prettier |
| Conteneurisation | **Docker / BuildKit** (image backend souveraine) |

## 2. Vue d'ensemble du pipeline

```mermaid
flowchart LR
    DEV["Dev — git push / PR"]
    subgraph CI["Intégration continue — GitHub Actions (ci.yml)"]
      B["job backend\ncheckout → Node 22 → npm ci → lint → build → test (vitest)"]
      F["job frontend\ncheckout → Node 22 → npm ci → lint → build → test (vitest + axe)"]
    end
    subgraph CD["Déploiement — GitLab CI (.gitlab-ci.yml, sur main)"]
      IMG["build image backend\n(BuildKit, secret CA)"]
      GLR["registre GitLab"]
      GIT["registre Gitea\n(miroir crane)"]
      DEVO["overlay dev\n(pull depuis Gitea)"]
    end
    PAGES["GitHub Pages\n(site de doc — deploy-docs.yml)"]

    DEV --> B
    DEV --> F
    B --> IMG
    F --> IMG
    IMG --> GLR --> GIT --> DEVO
    DEV --> PAGES
```

## 3. Protocole d'**intégration continue** (C2.1.2) — GitHub Actions `ci.yml`

- **Déclencheurs** : `push` et `pull_request` sur `main`.
- **Deux jobs parallèles** (backend, frontend) sur `ubuntu-latest`, Node 22.
- **Séquence par job (fail-fast)** :
  1. `checkout`
  2. `setup-node` (Node 22)
  3. `npm ci --legacy-peer-deps`
  4. **`lint`** (ESLint clean-code floor)
  5. **`build`** (compilation TypeScript)
  6. **`test`** (Vitest — unitaires ; le frontend inclut le **gate axe / RGAA**)
- **Ordre fail-fast** : lint → build → test (on ne teste pas si le code ne compile pas).

**Preuve — les exécutions de CI réelles** (GitHub Actions, lint + build + test sur backend et frontend) :

![Historique des exécutions de CI (GitHub Actions) — toutes au vert](./img/proof-ci.png)

## 4. Protocole de **déploiement** (C2.1.1) — GitLab CI `.gitlab-ci.yml`

Build **souverain** de l'image (indépendant de GitHub) :

1. **`build-backend`** (sur la branche par défaut) : `docker build` avec **BuildKit** + un **secret CA**
   (`RUN --mount=type=secret`) → image `ktayl-iam-backend:<short-sha>`.
2. **Push** vers le **registre GitLab** (`$CI_REGISTRY_IMAGE`).
3. Un **job crane** (sur le controller) **miroir** l'image vers le **registre Gitea** (souveraineté).
4. L'**overlay dev** **pull** l'image depuis **Gitea**.

> Historique : GAP wrapper-chart + Kargo **ne s'appliquent plus** (migration souveraine Gitea). Le site de
> doc, lui, est déployé par **`deploy-docs.yml`** → **GitHub Pages**.

## 5. Critères de qualité & de performance

| Critère | Outil / seuil |
|---|---|
| Qualité du code | **ESLint** (clean-code floor : complexité, longueur, nommage) + compilation TS stricte |
| Tests | **Vitest** unitaires — couverture **lignes 69,95 %** (cf. [tests](./tests-unitaires.md)) |
| Accessibilité | **gate axe** (RGAA) en CI (cf. [RGAA](./accessibilite-rgaa.md)) |
| Sécurité | mesures OWASP (cf. [OWASP](./owasp-top10.md)) ; image **souveraine** (supply-chain) |
| Régression | la CI rejoue lint+build+test à **chaque push/PR** → blocage avant merge |

## 6. Couverture des compétences (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Protocole d'**intégration continue** explicité + séquences | §3 (ci.yml, 2 jobs, séquence fail-fast) |
| Protocole de **déploiement continu** explicité + séquences | §4 (GitLab CI → GitLab → Gitea → overlay dev) |
| Environnement de développement détaillé | §1 (langage/compilateur, runtime, serveur d'app, gestion de sources) |
| Critères de qualité et de performance | §5 (lint, build, couverture, axe, sécurité) |
