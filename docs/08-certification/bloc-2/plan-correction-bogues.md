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
| **Build de doc cassé** (`Unexpected character /`) | CI / build local | MDX v3 parse `<https://…>` (autolink) comme du JSX | Remplacer par un lien markdown `[texte](url)` | Réflexe : jamais d'autolink `<url>` en MDX |
| **Lien interne cassé** (OWASP) | `onBrokenLinks: throw` au build | Chemin relatif erroné (`../` au lieu de `../../`) | Corriger la profondeur relative | Le build (throw) garantit 0 lien mort avant merge |
| **Port 3000 occupé** (`EADDRINUSE`) | lancement local du backend | port pris par un conteneur voisin (retrieva) | Basculer le backend sur `:3100` (+ redirect Authentik) | Vérifier les ports libres avant un run local |
| **`npm prune` ERESOLVE** (dépendances) | CI | graphe de peer-deps du scaffold Nest 12 | `--legacy-peer-deps` (cohérent avec `npm ci`) | Aligner les flags npm CI ↔ local |
| **Deploy Docs « zombie »** (run bloqué *queued*) | page 404 après merge | run resté coincé (fenêtre transitoire) | **Annuler + re-dispatch** un run neuf | Si un push ne déploie pas → annuler le run du groupe `pages` + redispatch |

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
