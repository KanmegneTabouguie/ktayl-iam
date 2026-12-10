---
sidebar_position: 3
title: Consignation des anomalies
---

# Processus et fiche de consignation des anomalies

> **Livrable Bloc 4 — issue `#29`.** Couvre **C4.2.1** (⛔ éliminatoire). Critères de la grille :
> *le processus de collecte et de consignation est structuré et adapté à la typologie du logiciel ; la
> fiche contient de quoi reproduire le bogue ; une analyse du bogue et des préconisations de correction
> sont explicitées.*

## 1. Processus de collecte et de consignation

Les anomalies de ktayl-IAM proviennent de quatre canaux, centralisés dans un **unique registre : les
issues GitHub** du dépôt (étiquette `bug`), ce qui en fait l'outil de consignation adapté à un projet
logiciel versionné.

```mermaid
flowchart LR
    SRC["Sources\nCI en échec · supervision/alerte · QA live · retour utilisateur"]
    TRI["Tri & consignation\nissue GitHub (label bug) + fiche"]
    ANA["Analyse\nreproduction · sévérité · cause racine"]
    FIX["Correction\nfix → CI → déploiement"]
    VER["Vérification\ntest de non-régression"]
    SRC --> TRI --> ANA --> FIX --> VER
```

| Étape | Contenu | Outil |
|---|---|---|
| **Collecte** | détection via CI, supervision, recette QA ou retour utilisateur | alertes + issues GitHub |
| **Consignation** | ouverture d'une **issue** + remplissage de la **fiche** (ci-dessous) | GitHub (label `bug`) |
| **Analyse** | reproduction, évaluation de la sévérité, cause racine | fiche §3 |
| **Traitement** | correctif livré par le pipeline | cf. [traitement d'anomalie](./traitement-anomalie.md) |

Ce processus prolonge, côté exploitation, le [plan de correction des bogues du Bloc 2](../bloc-2/plan-correction-bogues.md).

## 2. Modèle de fiche de consignation

Chaque anomalie est consignée selon un modèle reproductible :

| Champ | Description |
|---|---|
| **Identifiant** | numéro d'issue GitHub |
| **Titre** | résumé court et explicite |
| **Sévérité** | bloquante / majeure / mineure |
| **Environnement** | version, navigateur/runtime, service concerné |
| **Étapes de reproduction** | la suite d'actions qui déclenche le bogue |
| **Comportement observé** | ce qui se passe réellement (logs/erreur) |
| **Comportement attendu** | ce qui devrait se passer |
| **Analyse / cause racine** | diagnostic technique |
| **Préconisations de correction** | la (ou les) piste(s) de correction |
| **Non-régression** | le test ajouté pour éviter la récidive |

## 3. Fiche remplie — anomalie réelle du projet

> Exemple d'anomalie réellement rencontrée et traitée sur ktayl-IAM.

| Champ | Valeur |
|---|---|
| **Identifiant** | `IGA-SYNC-DUP` |
| **Titre** | Double appartenance Authentik créée lors d'un second octroi |
| **Sévérité** | **Majeure** (incohérence du référentiel d'accès) |
| **Environnement** | backend NestJS, module `sync`, provisioning Authentik |
| **Étapes de reproduction** | 1. demander un rôle, le faire approuver (four-eyes) ; 2. relancer la réconciliation planifiée alors que l'appartenance existe déjà ; 3. observer une **seconde** écriture d'appartenance pour le même couple (utilisateur, groupe) |
| **Comportement observé** | l'octroi n'était pas idempotent : un même grant pouvait produire deux appartenances au même groupe Authentik |
| **Comportement attendu** | un octroi logique = **une** appartenance (invariant « un octroi = une appartenance ») |
| **Analyse / cause racine** | l'opération de provisioning écrivait sans vérifier l'état courant du groupe côté Authentik — pas de contrôle d'existence avant écriture |
| **Préconisations de correction** | rendre la **synchronisation idempotente** : un **réconciliateur** qui calcule l'écart entre l'état désiré (grants gouvernés) et l'état réel (appartenances Authentik) et n'écrit que le **delta** |
| **Non-régression** | test de l'invariant « un octroi = une appartenance » ; la réconciliation rejouée ne crée aucune écriture si l'état est déjà conforme |

## 4. Couverture de la compétence C4.2.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Processus de collecte/consignation structuré et adapté | §1 (4 canaux → registre d'issues GitHub + fiche) |
| La fiche contient de quoi reproduire le bogue | §2 (champ *étapes de reproduction*) + §3 (fiche remplie) |
| Analyse du bogue + préconisations de correction | §3 (champs *analyse/cause racine* + *préconisations*) |
