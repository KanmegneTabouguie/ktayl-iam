---
sidebar_position: 1
title: Vue d'ensemble
---

# Certification RNCP39583 — Expert en développement logiciel

**ktayl-IAM est le projet support de la certification.** Cette plateforme de gouvernance des accès
(IAM/IGA) sert de fil rouge pour démontrer les 4 blocs de compétences du titre *Expert en développement
logiciel* (RNCP39583).

## Règle de validation

- La certification s'obtient par la **validation des 4 blocs**.
- Un bloc est validé si **≥ 50 % des compétences** sont acquises **ET** **aucune compétence éliminatoire**
  n'est non-acquise.
- Jury = **2 professionnels externes** du domaine.

## Les 4 blocs

| Bloc | Intitulé | Épreuve | Livrable | Compétences éliminatoires |
|---|---|---|---|---|
| **1** | Cadrer un projet | 🎤 **Oral** 45 min (30 + 15) + support | présentation d'un cadrage à un client | C1.1.1 · C1.2.2 · C1.3.2 · C1.4.1 · C1.6 |
| **2** | Concevoir & développer | 📄 **Écrit** — dossier **30 p max** + **code source** | dossier + code | C2.2.1 · C2.2.2 · C2.2.3 · C2.3.1 |
| **3** | Coordonner & piloter | 🎤 **Oral** 45 min + **démo** + support | présentation de la gestion de projet | C3.1 · C3.2.1 · C3.4.2 |
| **4** | Maintenir en condition opérationnelle | 📄 **Écrit** — dossier **20 p max** | dossier | C4.1.2 · C4.2.1 · C4.3.2 |

→ **2 blocs oraux** (1 et 3) · **2 blocs documentaires** (2 et 4). Le Bloc 2 exige aussi le **code**, le Bloc 3 une **démo live**.

## Cadrage retenu

ktayl-IAM est cadré dans le contexte de l'organisation **ktayl-solution IS** (l'assureur fictif), qui joue
le rôle de **commanditaire** ; les rôles de gouvernance de l'IS constituent l'**équipe** simulée. Le
candidat tient le rôle d'**Expert développeur** qui *cadre → développe → pilote → maintient* ktayl-IAM pour
ce commanditaire.

> **Le récit complet** (assureur régulé · IS on-premise souverain · identité-périmètre · pourquoi
> construire plutôt qu'acheter) est la source de vérité du « pourquoi » →
> **[Contexte & récit du projet](./contexte-recit.md)**.

## Suivi (GitHub Project)

Le backlog de certification est suivi sur le **GitHub Project** du produit :
[github.com/users/KanmegneTabouguie/projects/1](https://github.com/users/KanmegneTabouguie/projects/1).

### Bloc 2 — en cours de production

Découpé en 1 epic + 10 stories (issues `#8`→`#18`, préfixe `[CERT-B2-xx]`). Plan de référence :
`certificationdoc/bloc2-backlog-plan.md`. Les livrables produits sont rédigés ici, dans `docs/`, puis
assemblés en un dossier ≤ 30 pages.

## Artefacts déjà mobilisables

- **Architecture** → [Solution Architecture](../02-architecture/solution-architecture.md) · [Échanges métier (C4-C2)](../02-architecture/business-exchanges.md) · [NFR](../02-architecture/nfr-register.md) · [Threat model](../02-architecture/threat-model.md) · [ADRs](../02-architecture/adr/000-index.md)
- **Modèle d'accès** → [Access & Authorization Model](../03-access-model/access-role-model.md)
- **Capacités** → [External collaborator onboarding](../04-capabilities/external-collaborator-onboarding.md)
- **Pilotage** → [Delivery & Sprints](../05-delivery/iga-v1-sprint-plan.md)
