---
sidebar_position: 9
title: Estimation des coûts & budget
---

# Estimation des coûts et budget prévisionnel

> **Artefact Bloc 1 — issue `#58`.** Couvre **C1.4.2**. Critères de la grille : *l'estimation des coûts est
> cohérente avec la charge de travail ; le budget prévisionnel est élaboré ; les principaux postes de coûts
> sont identifiés (licence utilisateur, développement, infrastructures, etc.).*

## 1. Hypothèses de chiffrage

| Hypothèse | Valeur |
|---|---|
| Charge totale (cf. [CDCF/charge](./cdcf-charge.md)) | **≈ 84 j/h** (v1 ≈ 40 j/h) |
| Taux journalier moyen (TJM) développeur expert | **500 €/j** (hypothèse de cadrage) |
| Licences logicielles | **0 €** (NestJS, Next.js, PostgreSQL, Authentik = open-source) |
| Infrastructure | **0 € nouveau** (self-hosted, rentre dans le quota — NFR COST-1) |

## 2. Budget prévisionnel (postes de coûts)

| Poste | Détail | Coût (v1, 40 j/h) | Coût (complet, 84 j/h) |
|---|---|--:|--:|
| **Développement** | charge × TJM | 20 000 € | 42 000 € |
| **Licence utilisateur** | briques open-source | 0 € | 0 € |
| **Infrastructure** | cluster self-hosted existant, quota ns | 0 € | 0 € |
| **Intégrations** | Authentik / ERPNext (déjà en place) | 0 € | 0 € |
| **Exploitation / maintenance** (an 1) | ~10 % du développement (MCO, cf. Bloc 4) | 2 000 € | 4 200 € |
| **Total** | | **22 000 €** | **46 200 €** |

## 3. Comparaison avec l'alternative d'achat (SaaS)

Pour objectiver le choix *build* (ADR-006), on compare au coût récurrent d'une solution SaaS
(Entra ID Governance, ~ordre de grandeur d'abonnement par utilisateur) :

| Scénario | Coût an 1 | Coût an 3 (cumulé) | Nature |
|---|--:|--:|---|
| **Build sur mesure (v1)** | ~22 000 € | ~26 000 € (+ MCO) | **CAPEX** ponctuel + MCO faible |
| **SaaS (abonnement/utilisateur)** | récurrent, croît avec l'effectif | récurrent ×3 | **OPEX** permanent + données hors site |

Le build est un **investissement ponctuel** qui s'amortit : pas d'abonnement récurrent, pas de coût par
utilisateur, souveraineté des données — cohérent avec le contexte self-hosted.

## 4. Cohérence coût ↔ charge

Le budget dérive **directement** de la charge en j/h (§1 × TJM) : 40 j/h × 500 € = 20 000 € (développement
v1), auquel s'ajoutent la MCO et zéro licence/infra. L'estimation est donc **cohérente et traçable**
jusqu'à l'arbre fonctionnel du [CDCF](./cdcf-charge.md).

## 5. Couverture de la compétence C1.4.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Estimation cohérente avec la charge | §1 + §4 (charge × TJM) |
| Budget prévisionnel élaboré | §2 |
| Principaux postes de coûts identifiés | §2 (développement, licence, infrastructure, exploitation) |
