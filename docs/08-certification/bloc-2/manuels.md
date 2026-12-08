---
sidebar_position: 9
title: Manuels (déploiement · utilisation · mise à jour)
---

# Manuels

> **Livrable Bloc 2 — issue `#16`.** Couvre **C2.4.1** (documentation technique d'exploitation). Critères
> de la grille : *manuels rédigés avec clarté ; la documentation décrit les choix opérés (technologies,
> langages…)*. Trois manuels : **déploiement**, **utilisation**, **mise à jour**.

## Stack (rappel)
NestJS (API, TypeScript) · Next.js (UI) · PostgreSQL (TypeORM) · **Authentik** (OIDC/SSO). Détails :
[conception](./conception-prototype.md) · [CI/CD](./ci-cd-protocol.md).

---

## 1. Manuel de déploiement

### 1.1 Prérequis (dépendances)
- **PostgreSQL** (une base `ktayl_iam` + un rôle).
- **Authentik** : une **application OIDC** `ktayl-iam` (provider confidential, redirect = `…/api/auth/callback`,
  scopes `openid profile email`, grant `authorization_code`) + un **groupe admin** (`ktayl-admin`).
- Node.js 22.

### 1.2 Configuration (`backend/.env`)
`DATABASE_*` (host/port/user/password/name) · `SESSION_SECRET` · `AUTHENTIK_ISSUER` / `AUTH_URL` /
`TOKEN_URL` / `USERINFO_URL` / `CLIENT_ID` / `CLIENT_SECRET` / `CALLBACK_URL` · `ADMIN_GROUP=ktayl-admin`.
> En production les secrets viennent d'**ESO→Vault**, jamais de Git.

### 1.3 Base de données
```bash
cd backend && npm ci --legacy-peer-deps
npm run db:migrate        # applique les migrations (schéma + seed du catalogue)
```

### 1.4 Lancer
```bash
cd backend  && npm run start:dev        # API — http://localhost:3000 (prefix /api)
cd frontend && npm run dev              # UI  — http://localhost:3001
```

### 1.5 Déploiement souverain (cible)
Sur `main`, **GitLab CI** build l'image backend → **registre GitLab** → miroir **Gitea** → l'**overlay dev**
pull l'image. (Cf. [protocole CI/CD](./ci-cd-protocol.md).)

---

## 2. Manuel d'utilisation

L'application a **deux espaces** (login SSO Authentik requis).

### 2.1 Espace employé — `/me`
- **Demander un accès** (`/me/request`) : choisir une **application** puis un **rôle** → *Submit*. Chaque
  rôle demandé déclenche une **double approbation** (manager + role owner).
- **Suivre** ses demandes (`/me/requests`) — l'état par leg.
- **Mes accès** (`/me/access`) — les habilitations détenues.
- **Approuver** (`/me/approvals`) — les legs qui vous sont assignés (si vous êtes manager / role owner).

### 2.2 Espace admin / IT — `/admin`
- **Catalog** (`/admin`) — gérer applications + rôles (↔ groupes Authentik).
- **Access requests** (`/admin/requests`) — file complète, réassignation d'un leg.
- **External collaborators** (`/admin/external-collaborators`) — onboarder un externe (sponsor + Security,
  périmètre scopé, expiry).
- **Service accounts** (`/admin/service-accounts`) — comptes techniques (four-eyes).
- **Audit log** (`/admin/audit`) — journal append-only, filtrable, export CSV/JSON.

---

## 3. Manuel de mise à jour

### 3.1 Versions du logiciel
Versioning par **release-please** (Conventional Commits → SemVer + CHANGELOG + release). Cf.
[versioning](./versioning.md). Pour publier : fusionner la **« release PR »** générée.

### 3.2 Mettre à jour les dépendances
```bash
npm outdated        # lister
npm update          # MàJ mineures/patch
npm audit           # vulnérabilités
```
> L'automatisation (Dependabot/Renovate) + la politique de MàJ relèvent du **Bloc 4 (C4.1.1)**.

### 3.3 Déployer une nouvelle version
Un `git push` sur `main` déclenche la CI (lint+build+test) puis le build d'image (GitLab → Gitea) ;
l'overlay dev pull la nouvelle image. Appliquer les **migrations** si le schéma a changé (`npm run db:migrate`).

---

## 4. Couverture du critère C2.4.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Manuels rédigés avec clarté | §1 (déploiement) · §2 (utilisation) · §3 (mise à jour) |
| La documentation décrit les choix (technologies, langages) | Stack + renvois conception/CI-CD/versioning |
