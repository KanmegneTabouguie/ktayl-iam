---
sidebar_position: 3
title: Opportunités & menaces (SWOT)
---

# Cartographie des opportunités et des menaces

> **Artefact Bloc 1 — issue `#52`.** Couvre **C1.2.1**. Critères de la grille : *cartographie via un outil
> adapté (SWOT) ; analyse de l'impact des interactions avec d'autres projets, de l'impact environnemental,
> des préconisations de sécurité, des points de vigilance et des opportunités à exploiter.*

## 1. Matrice SWOT du projet ktayl-IAM

```mermaid
quadrantChart
    title SWOT — ktayl-IAM
    x-axis Interne --> Externe
    y-axis Negatif --> Positif
    quadrant-1 Opportunites
    quadrant-2 Forces
    quadrant-3 Faiblesses
    quadrant-4 Menaces
    Authentik deja en place: [0.2, 0.85]
    Stack maison coherente: [0.3, 0.75]
    Four-eyes preuve DORA: [0.25, 0.65]
    Conformite reglementaire: [0.75, 0.8]
    Portfolio niveau expert: [0.8, 0.7]
    Cout infra nul self-hosted: [0.7, 0.6]
    Cible haute valeur: [0.75, 0.25]
    Dependance Authentik ERPNext: [0.8, 0.15]
    Charge de build produit reel: [0.25, 0.3]
    Couplage a surveiller: [0.2, 0.2]
```

| Forces (interne +) | Faiblesses (interne −) |
|---|---|
| Authentik (IdP) **déjà en place** → pas d'auth à construire | C'est un **produit réel à construire** (charge, pas un déploiement) |
| Stack **cohérente** avec le reste de l'IS (TypeScript) | **Couplage** à surveiller (frontières du monolithe modulaire) |
| Le **four-eyes** produit une preuve de contrôle directe | Cible **haute valeur** (la plateforme octroie des accès) |

| Opportunités (externe +) | Menaces (externe −) |
|---|---|
| **Conformité** DORA / ISO 27001 / RGPD (le produit EST la preuve) | **Compromission** = accès arbitraire à toute application |
| **Livrable portfolio** de niveau expert (build sur mesure) | **Dépendances** Authentik / ERPNext (disponibilité amont) |
| **Coût d'infrastructure quasi nul** (self-hosted, rentre dans le quota) | **Dérive** d'un groupe modifié à la main (hors plateforme) |

## 2. Impact des interactions avec d'autres projets (adhérences)

| Projet / système | Adhérence | Action à mener |
|---|---|---|
| **Authentik** (SSO/IdP) | ktayl-IAM **écrit** les groupes/appartenances, **lit** l'annuaire | jeton API à moindre privilège ; ne jamais contourner l'enforcement |
| **ERPNext / HR** | source du **manager** (four-eyes) + du **matricule** | lecture seule ; le manager vient de la RH, jamais de la requête |
| **Homer + apps gated** | **premières applications gouvernées** | migrer leurs groupes Authentik sous gouvernance |
| **n8n** | seam d'intégration (événement JML onboarding) | IAM **émet** l'événement ; n8n écrit l'aval (jamais l'inverse) |

## 3. Impact environnemental

- **Empreinte minimale** : une petite API NestJS + une UI Next.js + une base PostgreSQL ; **rentre dans le
  quota de namespace existant**, **aucune nouvelle dépense cloud** (NFR COST-1).
- **Self-hosted / mutualisé** sur un cluster déjà allumé → pas de serveur dédié supplémentaire.
- **Sobriété** : pas d'agent lourd sur poste (web-first/BYOD), image conteneur unique.

## 4. Préconisations de sécurité (issues de l'analyse)

- **Jeton Authentik à moindre privilège** (gérer uniquement groupes/appartenances), via ESO→Vault.
- **Default-deny egress** : la plateforme ne parle qu'à Authentik + PostgreSQL + ERPNext.
- **Audit inaltérable** de chaque octroi/approbation ; **réconciliation** anti-dérive.
- Détail exhaustif : [threat model / risques](./risques.md) (C1.2.3).

## 5. Points de vigilance & opportunités à exploiter

| Points de vigilance | Opportunités à exploiter |
|---|---|
| Tenir les **frontières** du monolithe modulaire | Étendre la gouvernance (SCIM, certification d'accès, PIM) |
| Surveiller la **dérive** (réconciliateur + alerte) | Capitaliser la **preuve de conformité** pour l'audit |
| **Disponibilité** des dépendances amont | Réutiliser Authentik pour l'**accès conditionnel** (MFA/risk) |

## 6. Couverture de la compétence C1.2.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Cartographie via un outil adapté (SWOT) | §1 |
| Impact interactions autres projets + impact environnemental | §2 + §3 |
| Préconisations de sécurité | §4 |
| Points de vigilance + opportunités à exploiter | §5 |
