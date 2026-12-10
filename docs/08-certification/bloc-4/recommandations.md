---
sidebar_position: 5
title: Recommandations d'amélioration
---

# Recommandations d'amélioration

> **Livrable Bloc 4 — issue `#31`.** Couvre **C4.3.1**. Critères de la grille : *les recommandations
> d'amélioration sont argumentées (gain en coût / délai) ; elles sont réalistes et réalisables ; elles
> renforcent l'attractivité du logiciel.*

## 1. Méthode

Les axes ci-dessous sont issus de l'exploitation réelle du produit (écarts observés, retours des parties
prenantes) et des standards du domaine IGA. Chacun est **argumenté** (bénéfice), **chiffré** en effort et
qualifié de **réaliste** au regard de l'architecture existante (monolithe modulaire, voir
[conception](../bloc-2/conception-prototype.md)).

## 2. Recommandations priorisées

| # | Amélioration | Argument (gain) | Effort | Réaliste car… |
|---|---|---|---|---|
| **R1** | **MFA/TOTP obligatoire** sur les comptes à privilèges | réduit le risque de compromission de compte admin (gain sécurité + conformité) | S | Authentik fournit déjà le facteur TOTP — activation d'un flow, pas de dév |
| **R2** | **Campagnes de certification d'accès** (revue périodique *who-has-what*) | détecte et retire les accès dormants (réduction de la surface d'attaque, exigence d'audit) | M | le journal d'audit append-only expose déjà *who-has-what* ; reste l'orchestration de campagne |
| **R3** | **Accès juste-à-temps (JIT / PIM)** pour les rôles sensibles | un privilège n'existe que le temps nécessaire (moindre privilège temporel) | M | le modèle de grants avec expiration (ADR-014 *access-expiry*) est déjà en place — généraliser le TTL |
| **R4** | **Détection de séparation des tâches (SoD)** au moment de la demande | empêche l'octroi de combinaisons de rôles interdites (conformité) | M | le four-eyes et le catalogue de rôles existent — ajouter une matrice d'incompatibilités |
| **R5** | **Provisioning SCIM** vers les applications aval | automatise le *deprovisioning* (fin de contrat → retrait immédiat partout) | L | le seam événementiel JML (NATS) existe déjà — SCIM est un adaptateur de sortie supplémentaire |
| **R6** | **Métriques applicatives exposées** (endpoint `/metrics`) | supervision plus fine (latence, taux d'erreur natifs) au-delà du `/health` | S | NestJS + Prometheus = une intégration standard, faible coût |
| **R7** | **Tests d'intégration (L2) et de contrat (L3)** sur les frontières I/O | ferme l'écart de couverture sur les adaptateurs (Authentik, mail, NATS) et fiabilise les mises à jour | M | l'architecture ports/adaptateurs isole déjà ces frontières — les tester contre le vrai collaborateur |

## 3. Pourquoi ces axes renforcent l'attractivité du produit

- **R1–R4** alignent ktayl-IAM sur les attentes d'un **audit de conformité** (certification d'accès,
  moindre privilège, SoD) — c'est le cœur de valeur d'un outil IGA et un argument commercial direct.
- **R5** supprime le travail manuel de *deprovisioning*, le gain opérationnel le plus tangible pour un
  client (coût et risque de l'accès orphelin).
- **R6–R7** réduisent le coût de maintenance et le risque de régression, donc le **coût total de
  possession** — un argument de pérennité.

## 4. Séquencement proposé

1. **Court terme (quick wins)** : R1 (MFA), R6 (métriques) — effort faible, gain immédiat.
2. **Moyen terme** : R2 (certification d'accès), R3 (JIT), R4 (SoD), R7 (tests L2/L3).
3. **Long terme** : R5 (SCIM) — le plus structurant, à planifier une fois les fondations durcies.

## 5. Couverture de la compétence C4.3.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Recommandations argumentées (gain coût/délai) | §2 (colonnes *argument* + *effort*) + §3 |
| Réalistes et réalisables | §2 (colonne *réaliste car…* ancrée sur l'existant) + §4 (séquencement) |
| Renforcent l'attractivité du logiciel | §3 (conformité, gain opérationnel, coût de possession) |
