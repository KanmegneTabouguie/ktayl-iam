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
ktayl-solution est une compagnie d'**assurance**. Son **régulateur de tutelle** est l'**ACPR** (Autorité de
contrôle prudentiel et de résolution, adossée à la **Banque de France**), qui supervise les assureurs
français ; au niveau européen, l'**EIOPA** ; et la **CNIL** pour les données personnelles. Le cadre
applicable : **DORA** (résilience opérationnelle numérique du secteur financier), **Solvabilité II**,
**RGPD**, **ISO 27001**. Conséquence directe : le **contrôle d'accès** et la **traçabilité** ne sont pas
optionnels — ce sont des **exigences d'audit contrôlables par l'ACPR**.

### 2. Le système d'information — tout on-premise, souverain
L'IS n'est **pas dans le cloud** : il est **auto-hébergé** et **souverain**. Les données — au premier chef
les **données d'identité** — restent **sur site, sous juridiction française et européenne**, jamais
confiées à un hyperscaler étranger. Conséquences : **résidence des données** maîtrisée, **aucune
dépendance** à un fournisseur extraterritorial, **pas de *vendor lock-in***, et **contrôle de bout en bout**
de la pile technique. L'IS est **BYOD / zéro-trust** : pas de poste managé, donc **l'identité EST le
périmètre** de sécurité. Toutes les applications sont derrière un SSO unique, **Authentik** (l'« Entra »
maison, auto-hébergé).

### 3. Le déclencheur — authentifié, mais pas autorisé
Une fois connecté au SSO, un collaborateur atteint **tous** les outils : il y a authentification, mais
**aucune autorisation par rôle, application par application**. Pas de gouvernance : qui a quel accès,
pourquoi, qui l'a validé, comment le révoquer. C'est le trou que doit combler une **gouvernance des accès
(IAM/IGA)**.

### 4. La contrainte qui force le *build* (le cœur de l'histoire)
Combler ce trou avec un **IAM cloud** (Entra ID, Okta, SailPoint SaaS) poserait **trois problèmes de
souveraineté** rédhibitoires pour un assureur régulé :

- **Résidence & juridiction des données** — les données d'identité partiraient **hors site**, souvent chez
  un acteur **non-européen** soumis au **US CLOUD Act** (accès extraterritorial possible aux données) : un
  risque frontal pour le **RGPD** et pour la tutelle **ACPR**.
- **Risque ICT tiers (DORA)** — **DORA** scrute précisément la **dépendance à un prestataire ICT critique**.
  Confier l'IAM — le cœur du contrôle d'accès — à un SaaS externe crée exactement ce **risque de
  concentration** + de *lock-in* qu'un régulateur veut voir maîtrisé.
- **Zéro-trust** — un IAM cloud impose un **egress Internet** permanent vers un tiers, contraire au modèle
  *default-deny*.

Donc on **construit** la couche de gouvernance **sur l'IdP auto-hébergé (Authentik)** : sur mesure,
**souveraine, sous notre juridiction, sans tiers extraterritorial**. Décision tracée :
**ADR-006 (build vs buy)**.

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
        ⇒  un IAM cloud est exclu (données hors site · US CLOUD Act · risque ICT tiers DORA)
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
| Protection des données personnelles (RGPD / CNIL) | Données d'identité **sous juridiction FR/UE**, minimisation, **aucune externalisation cloud** (pas d'exposition au US CLOUD Act) |
| Maîtrise du risque ICT tiers (DORA / ACPR) | IAM **auto-hébergé** : pas de prestataire ICT critique externe, pas de concentration ni de *lock-in* |

## Le pitch de 30 secondes (pour l'oral)

> « Un assureur supervisé par l'**ACPR**, donc un domaine régulé, avec un système d'information
> **entièrement on-premise et souverain** où l'identité est le périmètre. Tout est derrière un SSO maison,
> Authentik — mais une fois connecté, on atteint tout : il manquait la **gouvernance des accès**.
> Impossible de la confier à un IAM cloud sans **exfiltrer des données d'identité régulées** hors de notre
> juridiction (RGPD, CLOUD Act) ni créer une **dépendance ICT tierce** que DORA veut justement maîtrisée.
> Alors on l'a **construite** sur Authentik : ktayl-IAM — souveraine. Chaque octroi passe par une **double
> validation**, tout est **tracé**, et les accès privilégiés sont **temporaires**. La plateforme n'est pas
> seulement conforme : elle **est** la preuve de conformité. »

## Où ce récit est décliné

- **Bloc 1 (cadrage)** : [analyse de la demande](./bloc-1/analyse-demande.md) · [audit de l'existant](./bloc-1/audit-existant.md) · [étude comparative](./bloc-1/etude-comparative.md) · [parties prenantes](./bloc-1/parties-prenantes.md).
- **Bloc 2 (concevoir)** : [conception & architecture](./bloc-2/conception-prototype.md).
- **Bloc 3 (piloter)** : [script oral](./bloc-3/script-oral.md) · [arbitrage](./bloc-3/arbitrage.md).
- **Bloc 4 (MCO)** : [recommandations](./bloc-4/recommandations.md).
