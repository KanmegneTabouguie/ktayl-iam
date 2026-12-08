---
sidebar_position: 7
title: Versioning & historique des versions
---

# Versioning & historique des versions

> **Livrable Bloc 2 — issue `#13`.** Couvre **C2.2.4** (volet *historique des versions*). Critères de la
> grille : *un système de gestion de versions est utilisé ; les évolutions du prototype sont tracées ; le
> logiciel est fonctionnel et manipulable en autonomie*.

## 1. Système de gestion de versions utilisé

ktayl-IAM utilise une chaîne de versioning à trois niveaux, **déjà en place** :

| Niveau | Mécanisme |
|---|---|
| **Code source** | **Git** (trunk-based : `main`), avec des **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`…) → chaque évolution est tracée, attribuée, signée (GPG) |
| **Artefact (image)** | Image backend taguée par **short-SHA immuable** (`ktayl-iam-backend:<sha>`) → traçabilité build ↔ commit |
| **Release (SemVer)** | **release-please** : à partir des Conventional Commits, génère la version SemVer + le **CHANGELOG** + les tags/releases |

## 2. Historique tracé — release-please + CHANGELOG

Fichiers ajoutés (racine du repo) :
- **`CHANGELOG.md`** — maintenu automatiquement.
- **`version.txt`** = `0.1.0` · **`.release-please-manifest.json`** = version courante.
- **`release-please-config.json`** (`release-type: simple`, `package-name: ktayl-iam`).
- **`.github/workflows/release.yml`** — à chaque push sur `main`, release-please ouvre/actualise une
  **« release PR »** ; à sa fusion, il crée le **tag `vX.Y.Z`** + la **GitHub Release** avec les notes.

**Comment ça marche :** `feat:` → bump mineur · `fix:` → bump patch · `feat!:` → bump majeur. Zéro étape
manuelle : la release PR accumule les changements et ne se fusionne que lorsqu'on décide de publier.

## 3. Le logiciel est manipulable en autonomie

Le prototype est **déployé (dev)** et **manipulable en autonomie** par un utilisateur (login SSO,
espaces `/me` et `/admin`) — cf. [conception & captures](./conception-prototype.md). Les évolutions
successives sont retrouvables via l'historique Git + le CHANGELOG.

## 4. Couverture du critère C2.2.4 — volet versions (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Un système de gestion de versions est utilisé | §1 — Git + Conventional Commits + SHA + release-please |
| Les évolutions sont tracées | §2 — CHANGELOG + release PR + tags SemVer |
| Le logiciel est fonctionnel et manipulable en autonomie | §3 — prototype déployé, login SSO réel |
