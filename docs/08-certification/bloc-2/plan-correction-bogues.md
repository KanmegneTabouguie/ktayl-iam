---
sidebar_position: 8
title: Plan de correction des bogues
---

# Plan de correction des bogues

> **Livrable Bloc 2 — issue `#15`.** Couvre **C2.3.2**. Critères de la grille : *les bogues sont détectés,
> qualifiés et traités ; une analyse des points d'amélioration est réalisée pour chaque test en échec ; les
> corrections sont conformes et garantissent le bon fonctionnement*.

## 1. Le processus (détection → qualification → correction)

```mermaid
flowchart LR
    D["Détection\nCI (lint/build/test) · gate axe · QA live · issues · retours users"]
    Q["Qualification\nreproduire · sévérité · analyse de cause"]
    C["Correction\nfix → CI rejoue → déploiement (CI/CD)"]
    A["Amélioration\nleçon par échec · test de non-régression"]
    D --> Q --> C --> A --> D
```

1. **Détection** — la CI (ESLint, build TypeScript, Vitest, **gate axe**) échoue au plus tôt ; s'ajoutent
   les **issues GitHub**, la **recette** ([cahier de recettes](./cahier-de-recettes.md)) et les retours
   utilisateurs.
2. **Qualification** — reproduire l'anomalie, évaluer la **sévérité**, identifier la **cause racine**.
3. **Correction** — corriger, laisser la **CI rejouer** (non-régression), puis **déployer** via le pipeline
   ([CI/CD](./ci-cd-protocol.md)).
4. **Amélioration** — pour chaque test en échec, une **leçon** + idéalement un **test de non-régression**.

## 2. Exemples réels traités

| Anomalie | Détection | Cause | Correction | Amélioration |
|---|---|---|---|---|
| Résolution de dépendances en échec (ERESOLVE) à l'installation | CI | graphe de *peer-dependencies* du squelette NestJS | option `--legacy-peer-deps` (cohérente CI ↔ local) | aligner les options npm entre CI et local |
| Requête rejetée en **422** sur un champ non prévu | tests L0/L2 | DTO strict (`forbidNonWhitelisted`) — comportement voulu mais à documenter | ajustement du DTO et du message d'erreur | test de non-régression sur le contrat d'entrée |
| Appartenance Authentik créée **en double** (double octroi) | réconciliation planifiée | octroi non idempotent | **synchronisation idempotente + réconciliateur** | invariant « un octroi = une appartenance » |
| Conflit de **port** en environnement de développement | lancement local | port déjà occupé par un autre service | configuration du port via variable d'environnement | documenter les prérequis d'environnement |

## 3. Garanties

- Les corrections passent **toujours par la CI** (lint+build+test rejoués) → non-régression avant merge.
- Le **four-eyes** et les tests unitaires ([tests](./tests-unitaires.md)) protègent les invariants métier
  lors d'une correction.

## 4. Couverture du critère C2.3.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Bogues détectés, qualifiés et traités | §1 (process) + §2 (exemples réels) |
| Analyse des points d'amélioration par test en échec | §2 (colonne « Amélioration ») |
| Corrections conformes garantissant le bon fonctionnement | §3 (CI rejouée, non-régression) |
