---
sidebar_position: 5
title: Besoins en compétences & plan de développement
---

# Évaluation des besoins en compétences et plan de développement

> **Artefact Bloc 3 — issue `#72`.** Couvre **C3.3.2**. Critères de la grille : *les compétences à
> mobiliser sont identifiées ; une grille d'évaluation (compétences actuelles / à acquérir) est commentée ;
> un plan de développement détaillé est établi ; des formations sont préconisées ; les modalités de
> formation sont adaptées au handicap.*

## 1. Compétences à mobiliser sur le projet

| Domaine | Compétences requises |
|---|---|
| **Backend** | NestJS / TypeScript, API REST, TypeORM, workflow (machine à états) |
| **Frontend** | Next.js / React, accessibilité RGAA |
| **Identité / sécurité** | OIDC / Authentik, moindre privilège, OWASP, séparation des tâches |
| **Données** | PostgreSQL, migrations, modélisation |
| **DevOps** | Docker, CI/CD, GitOps, supervision |
| **Intégration** | NATS/événementiel, n8n, HMAC |
| **Gestion de projet** | Agile/BMAD, planification, pilotage, arbitrage |

## 2. Grille d'évaluation (actuel → cible)

Échelle : 1 (notions) · 2 (autonome) · 3 (maîtrise) · 4 (expert).

| Compétence | Niveau actuel | Niveau cible | Écart |
|---|:--:|:--:|:--:|
| NestJS / TypeScript | 3 | 4 | +1 |
| Next.js / React | 3 | 3 | — |
| OIDC / Authentik | 2 | 3 | **+1** |
| Sécurité (OWASP / IGA) | 2 | 4 | **+2** |
| PostgreSQL / TypeORM | 3 | 3 | — |
| CI/CD / GitOps | 3 | 4 | +1 |
| Événementiel (NATS) | 2 | 3 | **+1** |
| Gestion de projet (Agile) | 3 | 4 | +1 |

**Commentaire.** Les écarts les plus forts sont sur la **sécurité / IGA** (+2) et l'**identité** (+1) — le
cœur de valeur du produit. Le projet a précisément servi de **support de montée en compétences** sur ces
axes (il *est* le plan de développement en action).

## 3. Plan de développement des compétences

| Besoin | Action de développement | Modalité |
|---|---|---|
| Sécurité / IGA (+2) | mapping **OWASP Top 10** appliqué (Bloc 2) + threat model + revues SEC | apprentissage par le projet + veille |
| Identité / Authentik (+1) | implémentation OIDC réelle + provisioning groupes | pair-review des ADR + documentation éditeur |
| Événementiel (+1) | intake NATS JetStream + contrat HMAC | tutoriel + test golden vector |
| Gestion de projet (+1) | conduite des 4 sprints + rétrospectives | rétro d'epic-boundary (amélioration continue) |

## 4. Formations préconisées (modalités adaptées)

| Formation | Public | Modalité (handicap pris en compte) |
|---|---|---|
| Sécurité applicative (OWASP, IGA) | dev / SEC | **e-learning** (rythme propre, sous-titres) + atelier |
| OIDC / fédération d'identité | dev | documentation + **replay vidéo** (accessible) |
| Agile / conduite de projet | PM / TL | atelier (présentiel **ou distanciel**, temps aménageable) |

**Adaptation au handicap :** modalités **distancielles** par défaut (BYOD, pas de contrainte de site),
supports **accessibles** (sous-titres, contraste), **temps aménagé** et poste adapté si nécessaire.

## 5. Couverture de la compétence C3.3.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Compétences à mobiliser identifiées | §1 |
| Grille d'évaluation (actuelles / à acquérir) commentée | §2 |
| Plan de développement détaillé | §3 |
| Formations préconisées + modalités adaptées au handicap | §4 |
