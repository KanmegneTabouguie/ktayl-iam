---
sidebar_position: 3
title: Sécurité — mapping OWASP Top 10
---

# Sécurité : couverture de l'OWASP Top 10 (2021)

> **Livrable Bloc 2 — issue `#11`.** Couvre la compétence **C2.2.3** (⛔ éliminatoire, volet sécurité) :
> *développer le logiciel en veillant à la sécurisation du code source…* Critère de la grille : **« les
> mesures prises permettent de couvrir les 10 failles principales décrites par l'OWASP »**.
> Complète le [Threat model](../../02-architecture/threat-model.md) (STRIDE).

## Mapping des 10 catégories → mesures réelles de ktayl-IAM

| # | Catégorie OWASP 2021 | Mesures dans ktayl-IAM | Statut |
|---|---|---|---|
| **A01** | Broken Access Control | Guards `@RequireCapability` / `@AdminOnly`, **deny-by-default** · **four-eyes** sans auto-approbation (`workflow/approver-resolution.ts`) · requêtes **self-scopées** (`/me` = matricule de session) · collaborateurs externes **scopés** (groupRefs, jamais birthright-plus) · enforcement **Authentik Application↔groupe** (ADR-003 → 403) | ✅ |
| **A02** | Cryptographic Failures | **Aucun mot de passe stocké** (OIDC Authentik) · secrets via **ESO→Vault**, jamais en Git · **HMAC** signant les événements HR (`lifecycle/hmac.ts`) · cookie session `httpOnly` + `secure` (prod) + `sameSite:lax` · **TLS** terminé à l'ingress | ✅ |
| **A03** | Injection | **TypeORM** (requêtes paramétrées — aucune concaténation SQL d'entrée utilisateur ; le SQL brut est uniquement du **DDL de migration statique**) · `ValidationPipe` (`whitelist` + `forbidNonWhitelisted` + `transform`) + **class-validator** sur les DTOs → entrée inconnue/malformée rejetée (422) | ✅ |
| **A04** | Insecure Design | **Sécurité par conception** : four-eyes, moindre privilège, deny-by-default, frontière à sens unique (IAM ne réécrit jamais ERPNext) · **threat model STRIDE** documenté + ADRs de sécurité | ✅ |
| **A05** | Security Misconfiguration | **`helmet`** (en-têtes de sécurité) · **CORS** restreint à `frontendUrl` + `credentials` · pas de creds par défaut (admin = groupe Authentik `ktayl-admin`) · `forbidNonWhitelisted` · config **12-factor** (rien en dur) | ✅ |
| **A06** | Vulnerable & Outdated Components | Lockfiles + images reconstruites en CI · `npm audit`. **MàJ automatisée des dépendances (Dependabot/Renovate) = livrable du Bloc 4 (C4.1.1)** — gap connu, tracké | 🟡 (Bloc 4) |
| **A07** | Identification & Authentication Failures | **Authentification 100 % déléguée à Authentik (OIDC)** — jamais réimplémentée · **MFA** côté Authentik · session en **Postgres** (`connect-pg-simple`), `httpOnly`, expiration 8 h, `saveUninitialized:false` | ✅ |
| **A08** | Software & Data Integrity Failures | **HMAC** vérifié sur les événements HR entrants (intégrité JML) · **ServiceKeyGuard** sur les webhooks n8n (`auth/service-key.guard.ts`) · **audit append-only** (immuable) · sync **idempotent + réconciliateur** (pas de dérive silencieuse) · *signature d'image (cosign/SBOM) = roadmap du pipeline souverain* | ✅ (signing 🟡) |
| **A09** | Security Logging & Monitoring Failures | **`audit_log` append-only** : chaque grant/revoke/approve/provision tracé (actor · action · entity · at) · who-has-what **admin/auditeur only** (menace T7) · export CSV/JSON. **Supervision runtime = Bloc 4 (C4.1.2)** | ✅ (monitoring → Bloc 4) |
| **A10** | Server-Side Request Forgery (SSRF) | Surface faible : le backend n'appelle que des **endpoints fixes et connus** (API Authentik, ERPNext HR, webhook n8n — depuis la config) ; **aucune URL fournie par l'utilisateur** n'est fetchée · egress contraint (netpol en cluster) | ✅ |

## Points d'honnêteté (gaps assumés + plan)

- **A06 (composants)** : aujourd'hui, mises à jour de dépendances **manuelles** + `npm audit`. L'automatisation
  (Dependabot/Renovate + politique de MàJ) est le **livrable C4.1.1 du Bloc 4** — c'est un choix de séquençage,
  pas un oubli.
- **A08 (intégrité supply-chain)** : l'intégrité des **données** (HMAC, audit append-only, réconciliation
  idempotente) est couverte ; la **signature d'image** (cosign + SBOM) sur le pipeline souverain Gitea est en
  **roadmap**.
- **A09 (monitoring)** : la **journalisation** est forte (audit append-only) ; la **supervision/alerte runtime**
  est le **livrable C4.1.2 du Bloc 4**.

## Couverture de la compétence C2.2.3 — volet sécurité (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Les mesures couvrent les **10 failles principales** de l'OWASP | le tableau ci-dessus — chaque A01–A10 a une mesure réelle (2 catégories complétées au Bloc 4, avec plan explicite) |
