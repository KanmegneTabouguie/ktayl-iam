---
sidebar_position: 1.5
title: Contexte & récit du projet
---

# Contexte & récit du projet

> **Source de vérité du « pourquoi ».** Cette page fixe le **récit** derrière ktayl-IAM — le contexte
> organisationnel, le domaine régulé, l'IS souverain on-premise — pour qu'il reste **cohérent dans les
> quatre blocs**. Les orals (Bloc 1 cadrage, Bloc 3 pilotage) s'appuient dessus ; les dossiers écrits
> (Bloc 2, Bloc 4) en héritent.

## Le récit en une phrase

> **ktayl-solution est un assureur dont tout le système d'information est auto-hébergé et souverain ; sa
> sécurité repose sur l'identité. Il manquait une façon gouvernée de décider _qui a quel droit dans quelle
> application_ — et comme les données d'identité sont régulées, cette brique ne pouvait pas être un IAM
> cloud : il fallait la _construire_ sur l'IdP maison. C'est ktayl-IAM.**

## Le récit déroulé (5 temps)

### 1. L'organisation & le domaine — un assureur, donc un domaine régulé
ktayl-solution est une compagnie d'**assurance**. Ce secteur impose un cadre réglementaire lourd :
**DORA** (résilience opérationnelle numérique), **ACPR**, **Solvabilité II**, **RGPD**, **ISO 27001**.
Conséquence directe : le **contrôle d'accès** et la **traçabilité** ne sont pas optionnels — ce sont des
exigences d'audit.

### 2. Le système d'information — tout on-premise, souverain
L'IS n'est **pas dans le cloud** : il est **auto-hébergé** (plateforme souveraine). Pas de dépendance à un
hyperscaler. Il est **BYOD / zéro-trust** : pas de poste managé, donc **l'identité EST le périmètre** de
sécurité. Toutes les applications sont derrière un SSO unique, **Authentik** (l'« Entra » maison,
auto-hébergé).

### 3. Le déclencheur — authentifié, mais pas autorisé
Une fois connecté au SSO, un collaborateur atteint **tous** les outils : il y a authentification, mais
**aucune autorisation par rôle, application par application**. Pas de gouvernance : qui a quel accès,
pourquoi, qui l'a validé, comment le révoquer. C'est le trou que doit combler une **gouvernance des accès
(IAM/IGA)**.

### 4. La contrainte qui force le *build* (le cœur de l'histoire)
Combler ce trou avec un **IAM cloud** (Entra ID, Okta, SailPoint SaaS) exfiltrerait les **données
d'identité régulées hors site** — incompatible avec un IS **on-premise et souverain** d'un assureur (DORA,
RGPD) et contraire au zéro-trust (egress Internet). Donc on **construit** la couche de gouvernance **sur
l'IdP auto-hébergé (Authentik)**, sur mesure et souveraine. Décision tracée : **ADR-006 (build vs buy)**.

### 5. La solution — ktayl-IAM
Une plateforme de gouvernance des accès construite au-dessus d'Authentik (**NestJS + Next.js +
PostgreSQL**). Elle **décide, enregistre et provisionne** : demande → **double approbation (four-eyes)** →
provisioning des groupes Authentik → **audit inaltérable**. Autour : cycle de vie JML, collaborateurs
externes, comptes de service, et le **PIM juste-à-temps**. Principe : **Authentik applique ; ktayl-IAM
gouverne.**

## Les deux couches (à ne jamais confondre)

| Couche | Ce que c'est | Rôle |
|---|---|---|
| **ktayl-solution (l'IS)** | Le système d'information de l'assureur (infra + applications) | Le **contexte organisationnel** — l'« entreprise » et son infra. Le **commanditaire**. |
| **ktayl-IAM** | Le produit logiciel de gouvernance des accès | Le **livrable défendu** pour la certification RNCP39583 (cadré → conçu → piloté → maintenu). |

## Pourquoi chaque choix devient inévitable

Le récit rend les décisions **nécessaires**, pas arbitraires :

```
Domaine régulé (assurance, DORA/RGPD)
        +  IS on-premise & souverain
        +  zéro-trust / BYOD (identité = périmètre)
        ⇒  IdP auto-hébergé : Authentik
        ⇒  mais gouvernance des accès absente
        ⇒  un IAM cloud est exclu (données hors site)
        ⇒  CONSTRUIRE la gouvernance sur Authentik  →  ktayl-IAM
        ⇒  qui EST la preuve de conformité (moindre privilège · four-eyes · audit · accès time-boxé)
```

## La conformité par construction (le produit EST la preuve)

| Exigence du domaine régulé | Ce que ktayl-IAM fournit |
|---|---|
| Contrôle d'accès & moindre privilège (DORA, ISO 27001) | Autorisation par rôle et par application ; birthright minimal + reste sur demande |
| Séparation des tâches | **Double approbation** (manager + role owner), jamais d'auto-approbation |
| Traçabilité / preuve d'audit | **Audit append-only** de chaque demande/approbation/octroi/révocation + export |
| Accès privilégié maîtrisé | **PIM juste-à-temps** : éligibilité, fenêtre bornée, auto-expiration (fin du standing admin) |
| Protection des données personnelles (RGPD) | Données d'identité **souveraines, on-premise** ; minimisation ; pas d'externalisation cloud |

## Le pitch de 30 secondes (pour l'oral)

> « Un assureur, donc un domaine régulé, avec un système d'information **entièrement on-premise et
> souverain** où l'identité est le périmètre. Tout est derrière un SSO maison, Authentik — mais une fois
> connecté, on atteint tout : il manquait la **gouvernance des accès**. Impossible de la confier à un IAM
> cloud sans exfiltrer des données d'identité régulées. Alors on l'a **construite** sur Authentik :
> ktayl-IAM. Chaque octroi passe par une **double validation**, tout est **tracé**, et les accès
> privilégiés sont **temporaires**. La plateforme n'est pas seulement conforme : elle **est** la preuve de
> conformité. »

## Où ce récit est décliné

- **Bloc 1 (cadrage)** : [analyse de la demande](./bloc-1/analyse-demande.md) · [audit de l'existant](./bloc-1/audit-existant.md) · [étude comparative](./bloc-1/etude-comparative.md) · [parties prenantes](./bloc-1/parties-prenantes.md).
- **Bloc 2 (concevoir)** : [conception & architecture](./bloc-2/conception-prototype.md).
- **Bloc 3 (piloter)** : [script oral](./bloc-3/script-oral.md) · [arbitrage](./bloc-3/arbitrage.md).
- **Bloc 4 (MCO)** : [recommandations](./bloc-4/recommandations.md).
