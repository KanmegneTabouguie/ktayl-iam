---
sidebar_position: 6
title: Comptes rendus, points de validation & satisfaction
---

# Comptes rendus, points de validation et indicateurs de satisfaction

> **Artefact Bloc 3 — issue `#73`.** Couvre **C3.4.1**. Critères de la grille : *les comptes rendus sont
> clairs et ordonnés et facilitent la décision du client ; les points de validation sont organisés (suivi
> qualité) ; les indicateurs de satisfaction sont définis et cohérents.*

## 1. Les comptes rendus (rétrospectives d'epic-boundary)

À la clôture de chaque sprint, un **compte rendu basé sur preuves** est rédigé (une **rétrospective
d'epic-boundary**) et **versionné** dans le dépôt (`docs/05-delivery/`). Il suit un plan clair et ordonné :

| Rubrique du compte rendu | Contenu |
|---|---|
| **Périmètre livré vs prévu** | tableau story par story + verdict (fait / différé) |
| **Deltas honnêtes** | ce qui a changé du plan **et pourquoi** (décisions tracées) |
| **Preuves** | tests verts, QA live, promotion prod (vérifié, pas asserté) |
| **Ce qui a bien marché** | réutilisation, idempotence, discipline de mock |
| **À améliorer** | actions datées + priorité |
| **Verdict** | PASS / CONCERNS au niveau de l'epic |

**Exemple réel — rétrospective v3 (cycle de vie JML, 2026-10-05) :** verdict **PASS** pour le MVP
(S014–S017), live en prod, avec 3 deltas de conception documentés (groupe-birthright, intake NATS, départ
daté) et 5 actions d'amélioration priorisées. Ce compte rendu **facilite la décision** : il dit clairement
ce qui est livré, ce qui est différé, et pourquoi.

## 2. Points de validation (organisés pour le suivi qualité)

| Point de validation | Quand | Rôle (suivi qualité) |
|---|---|---|
| **Gate de préparation de sprint** | avant chaque sprint | une story « pas prête » n'entre pas en build |
| **Revue de PR (CODEOWNERS)** | à chaque merge | revue obligatoire avant `main` |
| **QA live (L5)** | avant promotion prod | test adversarial sur le dev déployé |
| **Rétro d'epic-boundary** | fin de sprint | verdict PASS/CONCERNS → ouvre (ou non) la suite |

Ces points sont **organisés en séquence** : préparation → réalisation → recette → validation, de sorte que
chaque avancée est **validée avant** d'engager la suivante.

## 3. Indicateurs de satisfaction

Définis pour mesurer l'**adhésion du commanditaire** et la **qualité perçue** :

| Indicateur de satisfaction | Mesure | Cible |
|---|---|---|
| **Fonctionnalités validées** à la démo | % des fonctions attendues démontrées et acceptées | 100 % du périmètre du sprint |
| **Écart au besoin** | retours du commanditaire sur conformité | 0 écart bloquant |
| **Respect des délais** | jalons tenus | ≥ 90 % |
| **Défauts post-livraison** | anomalies remontées après promotion | tendance décroissante (cf. Bloc 4) |

## 4. Couverture de la compétence C3.4.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Comptes rendus clairs et ordonnés, facilitant la décision | §1 (plan de la rétro + exemple v3) |
| Points de validation organisés (suivi qualité) | §2 |
| Indicateurs de satisfaction définis et cohérents | §3 |
