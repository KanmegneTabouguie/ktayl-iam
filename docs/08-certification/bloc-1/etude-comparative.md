---
sidebar_position: 7
title: Étude comparative des solutions
---

# Étude comparative des solutions techniques

> **Artefact Bloc 1 — issue `#56`.** Couvre **C1.3.2** (⛔ éliminatoire). Critères de la grille : *une
> analyse comparative est réalisée ; les choix retenus sont justifiés et adaptés ; les avantages et
> inconvénients sont analysés en termes de sécurité, environnements systèmes, réseaux, accessibilité et
> impact environnemental ; les ressources matérielles/techniques nécessaires sont identifiées.*
> Appuie l'[ADR-006](../../02-architecture/adr/000-index.md).

## 1. Les options évaluées

| Option | Nature |
|---|---|
| **A — Construire sur mesure** sur Authentik (NestJS + Next.js + PostgreSQL) | build |
| **B — Adopter MidPoint** (Evolveum, suite IGA open-source) | buy (self-hosted) |
| **C — Adopter Microsoft Entra ID Governance** (SaaS) | buy (cloud) |

## 2. Analyse comparative multicritère

Notation : ●●● fort · ●●○ moyen · ●○○ faible (au regard du besoin et du contexte **ktayl-solution**).

| Critère | A — Sur mesure | B — MidPoint | C — Entra ID (SaaS) |
|---|:--:|:--:|:--:|
| **Adéquation au besoin** (rôles par app + four-eyes + provisioning Authentik) | ●●● | ●●○ | ●●○ |
| **Sécurité** (contrôle total, moindre privilège, audit sur mesure) | ●●● | ●●● | ●●○ |
| **Environnements systèmes** (s'intègre à la stack TypeScript/k8s existante) | ●●● | ●○○ (Java/XML/Groovy) | ●○○ (cloud externe) |
| **Réseaux** (reste interne, default-deny, pas d'egress cloud) | ●●● | ●●○ | ●○○ (dépend d'Internet) |
| **Accessibilité / ergonomie** (UI maîtrisée, RGAA) | ●●● | ●○○ (UI générique) | ●●○ |
| **Impact environnemental** (empreinte, self-hosted, pas de serveur dédié) | ●●● | ●○○ (JVM lourde) | ●●○ (mutualisé mais cloud) |
| **Coût** (licences + infra) | ●●● (0 licence) | ●●○ (0 licence, infra JVM) | ●○○ (abonnement par utilisateur) |
| **Souveraineté / contrôle** | ●●● | ●●○ | ●○○ (hébergeur tiers, données hors site) |
| **Charge de mise en œuvre** | ●○○ (produit à bâtir) | ●●○ (à déployer/configurer) | ●●● (prêt à l'emploi) |
| **Valeur portfolio** (preuve de compétence expert) | ●●● | ●○○ | ●○○ |

## 3. Avantages / inconvénients détaillés

| Option | Avantages | Inconvénients |
|---|---|---|
| **A — Sur mesure** | contrôle total ; s'intègre parfaitement à l'IS (TypeScript) ; sécurité et UI sur mesure ; zéro licence ; livrable portfolio | **charge de développement** (produit réel à construire, sécuriser, maintenir) |
| **B — MidPoint** | mature, complet, open-source | lourd (JVM, config XML/Groovy) ; surdimensionné pour le besoin ; UI générique ; plus à exploiter/apprendre |
| **C — Entra ID** | prêt à l'emploi, riche | **SaaS externe** (souveraineté, données hors site, dépendance Internet) ; coût par utilisateur ; faible intégration self-hosted |

> **Axe environnemental détaillé → [éco-conception & numérique responsable](./eco-conception.md)** — les
> arguments de sobriété (empreinte, self-hosted, pas d'agent sur poste) + les métriques chiffrables y sont
> regroupés, avec le volet social (RGAA/RGPD).

## 4. Choix retenu et justification

> **Option A — construire sur mesure** (décision [ADR-006](../../02-architecture/adr/000-index.md)).

- **Adapté au besoin** : « chaque application a des rôles → donner à chaque utilisateur le rôle dont il a
  besoin » est exactement ce que la plateforme modélise, avec le **four-eyes** et le provisioning Authentik.
- **Adapté au contexte** : s'inscrit dans la stack et l'ethos *self-hosted* de l'IS ; **souveraineté** des
  données d'identité ; empreinte minimale.
- **Repli assumé** : MidPoint est **conservé comme alternative d'achat** si l'échelle l'exige un jour
  (ADR-006).

## 5. Ressources matérielles & techniques nécessaires

| Ressource | Détail |
|---|---|
| **Runtime** | conteneur Node.js (API NestJS + UI Next.js) — image unique |
| **Base de données** | une instance **PostgreSQL** (source de vérité) |
| **Hébergement** | cluster self-hosted existant, namespace à quota (pas de serveur dédié) |
| **Intégrations** | API Authentik (jeton à moindre privilège via ESO→Vault) ; lecture ERPNext (manager) |
| **Chaîne de build** | GitHub Actions (CI) + build d'image souverain + registre |
| **Humaines** | 1 développeur expert (voir [charge](./cdcf-charge.md) + [budget](./budget.md)) |

## 6. Couverture de la compétence C1.3.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Analyse comparative réalisée ; choix justifié et adapté | §2 (matrice) + §4 (justification) |
| Avantages/inconvénients : sécurité, environnements systèmes, réseaux, accessibilité, impact environnemental | §2 (lignes dédiées) + §3 |
| Ressources matérielles/techniques identifiées | §5 |
