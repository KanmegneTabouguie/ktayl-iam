---
title: Éco-conception & numérique responsable
---

# Éco-conception & numérique responsable (RSE logicielle)

> **Page de consolidation — transverse Bloc 1 (et Bloc 2 pour le volet social).** Regroupe en un seul
> endroit l'argumentaire « RSE logicielle » éclaté dans l'[étude comparative](./etude-comparative.md) (C1.3.2 ⛔),
> l'[architecture](./architecture.md) (C1.5), le [SWOT](./opportunites-menaces.md) (C1.2.1), la
> [préconisation](./preconisation.md) (C1.6 ⛔) et l'[accessibilité RGAA](../bloc-2/accessibilite-rgaa.md)
> (C2.2.3 ⛔). Objet : répondre d'un bloc à la question orale *« et l'impact environnemental / la démarche
> responsable ? »*. **Ce n'est pas une compétence autonome du référentiel** — c'est un axe d'analyse exigé
> à l'intérieur de compétences existantes, dont **plusieurs éliminatoires**.

## 1. Les deux volets de la RSE logicielle

| Volet | Ce que ça recouvre | Où c'est traité ici |
|---|---|---|
| **Éco-conception / numérique responsable** | réduire l'empreinte du code et de l'infra | §2 + §3 |
| **Social / inclusion / éthique** | accessibilité, protection des données, moindre privilège | §4 |

## 2. Éco-conception : les leviers appliqués

- **Architecture sobre** — un **monolithe modulaire** (une seule API NestJS + une UI Next.js), **une seule
  base PostgreSQL mutualisée** (pas de serveur de base dédié) ; un domaine = un module, pas de prolifération
  de micro-services ni de middleware lourd.
- **Infrastructure dimensionnée finement** — **image conteneur unique** *env-agnostique* construite **une
  fois** et promue dev→prod (Kargo, pas de reconstruction par environnement) ; réplicas **ajustés** (dev = 1,
  prod = 2) et non surprovisionnés ; **self-hosted sur un cluster déjà allumé** (matériel réemployé) → **aucun
  serveur dédié supplémentaire, aucune nouvelle dépense cloud** (NFR COST-1).
- **Sobriété réseau** — **default-deny egress** : la plateforme ne parle qu'à Authentik + PostgreSQL + ERPNext
  ; **aucun appel sortant vers un SaaS externe**, donc pas de transfert de données inutile vers Internet.
- **Sobriété fonctionnelle & UX** — **web-first / BYOD** : **aucun agent installé sur le poste** de
  l'employé (pas de calcul ni d'énergie côté client sur une flotte gérée, pas de cycle de vie matériel à
  financer) ; parcours UI simples, pas de média lourd en lecture automatique.

## 3. Métriques de sobriété (chiffrables pour l'oral)

| # | Métrique | Valeur | Preuve |
|---|---|---|---|
| M1 | Empreinte de déploiement | **2 conteneurs applicatifs + 1 PostgreSQL mutualisée** (0 serveur dédié) | manifests Helm — `services/ktayl-iam/` |
| M2 | Dépense d'infrastructure nouvelle | **0 €** — rentre dans le quota de namespace existant | NFR **COST-1** |
| M3 | Agents sur poste employé | **0** — 100 % navigateur (BYOD) | `project-governance.md` (BYOD) |
| M4 | Artefact par environnement | **1 image** construite une fois, promue dev→prod | pipeline Kargo (pas de rebuild par env) |

## 4. Volet social, inclusion & éthique

- **Accessibilité numérique (RGAA)** — l'UI est testée **axe** (gate CI RGAA), compétence **C2.2.3
  éliminatoire** → [accessibilite-rgaa](../bloc-2/accessibilite-rgaa.md).
- **Protection des données (RGPD)** — **minimisation** (la plateforme ne stocke qu'un matricule + des
  appartenances de rôle, jamais de secret en clair), **audit inaltérable** de chaque octroi/approbation.
- **Moindre privilège & éthique d'accès** — four-eyes, jeton Authentik scoped, SoD, recertification : la
  gouvernance d'accès **est** une pratique responsable (ni accès dormant, ni privilège excessif).

## 5. Hors périmètre (exclusion assumée)

Les **logiciels de pilotage RSE / ESG** (bilan GES scopes 1/2/3, **CSRD/VSME, ISO 26000**, plateformes type
Sami / Plan A / BlueKanGo) **ne font pas partie du référentiel** pour un projet de développement logiciel, et
ktayl-IAM **n'est pas un outil de reporting extra-financier**. C'est une **décision de périmètre**, pas une
lacune : l'éco-conception se démontre **dans la façon de construire le logiciel**, pas en déployant un SaaS ESG.

## 6. Couverture des compétences (grille)

| Compétence | ⛔ | Apport de cette page |
|---|:--:|---|
| **C1.3.2** Étude comparative (dont *impact environnemental*) | ⛔ | §2 + §3 consolident l'axe environnemental de la comparaison |
| **C1.6** Préconisation argumentée (dont impact environnemental) | ⛔ | §2 fournit l'argument « sur-mesure self-hosted = empreinte minimale » |
| **C1.5** Architecture (prend en compte l'impact environnemental) | | §2 (architecture sobre) + M1/M4 |
| **C1.2.1** SWOT (impact environnemental) | | §2 + §3 |
| **C2.2.3** Accessibilité RGAA (volet social) | ⛔ | §4 renvoie au livrable axe/RGAA |

> **Verdict :** l'éco-conception et le volet social sont **couverts et adossés à des compétences
> éliminatoires** (C1.3.2, C1.6, C2.2.3). Cette page n'ajoute pas de preuve nouvelle — elle **regroupe** la
> preuve existante pour une réponse orale nette.
