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
Combler ce trou avec un **IAM cloud** (Entra ID, Okta, SailPoint SaaS) poserait **deux problèmes de
souveraineté** rédhibitoires pour un assureur régulé :

- **Résidence & juridiction des données** — les données d'identité partiraient **hors site**, souvent chez
  un acteur **non-européen** soumis au **US CLOUD Act** (accès extraterritorial possible aux données) : un
  risque frontal pour le **RGPD** et pour la tutelle **ACPR**.
- **Risque ICT tiers & contrôle critique (DORA)** — **DORA** scrute précisément la **dépendance à un
  prestataire ICT critique**. Or, en **BYOD / zéro-trust, l'identité est le périmètre** de sécurité : la
  gouvernance des accès est donc **le contrôle le plus critique de l'IS**. La confier à un SaaS externe crée
  exactement le **risque de concentration** + le *lock-in* qu'un régulateur veut voir maîtrisés — on ne
  délègue pas son contrôle le plus critique à un tiers extraterritorial.

Donc on **construit** la couche de gouvernance **sur l'IdP auto-hébergé (Authentik)** : sur mesure,
**souveraine, sous notre juridiction, sans tiers extraterritorial**. Décision tracée :
**ADR-006 (build vs buy)**.

### 5. La solution — ktayl-IAM
Une plateforme de gouvernance des accès construite au-dessus d'Authentik (**NestJS + Next.js +
PostgreSQL**). Elle **décide, enregistre et provisionne** : demande → **double approbation (four-eyes)** →
provisioning des groupes Authentik → **audit inaltérable**. Autour : cycle de vie JML, collaborateurs
externes, comptes de service, et le **PIM juste-à-temps**. Principe : **Authentik applique ; ktayl-IAM
gouverne.**

## Genèse — pourquoi maintenant

**Le symptôme déclencheur.** Le besoin n'est pas né d'une théorie mais d'un **symptôme concret** : le
portail **Homer** laissait tout le monde voir tous les outils. On a corrigé le visible (deux portails
*group-gated*), mais ça a révélé le **vrai problème** : il n'y avait **aucune gouvernance** des accès.

**Pourquoi maintenant.** Trois raisons convergent : (1) l'IS a atteint une taille où le « tout le monde
voit tout » devient un **risque d'audit** (ACPR / DORA) ; (2) le modèle **BYOD / zéro-trust** fait de
l'identité le **seul** périmètre — le contrôle d'accès devient donc *le* contrôle critique ; (3) c'est la
brique qui manquait pour rendre l'IS **auditable**.

**Comment ça s'est déroulé** (par tranches, du socle au privilégié) :

| Étape | Ce qui a été livré |
|---|---|
| Symptôme **Homer** | correctif deux-portails → révèle le besoin de gouvernance |
| **v1 — socle** | catalogue applications/rôles, demande, four-eyes, provisioning, audit |
| **v2 — multi-utilisateur** | login réel, modèle de rôles |
| **v3 — cycle de vie JML** | arrivée / mutation / départ, provisioning complet (matricule, mailbox) |
| **v4 — comptes de service** | identités machine gouvernées |
| **IGA-07 externes** | collaborateurs externes (sponsor + Security, expiry) |
| **IGA-07 PIM** | accès privilégié juste-à-temps (dernier épic livré) |

## Les personas du récit

Mettre des visages sur l'histoire — qui sont les acteurs et ce qu'ils attendent :

| Persona | Rôle dans l'histoire | Ce qu'il/elle attend |
|---|---|---|
| **Direction de l'IS** (commanditaire) | fixe le besoin, finance, valide | une gouvernance conforme et auditable |
| **RSSI** | porte les exigences de sécurité | moindre privilège, four-eyes, audit — non négociables |
| **Auditeur ACPR** | contrôle les accès | prouver *qui a quoi, qui a validé*, zéro accès dormant |
| **IT / Admin** | gouverne au quotidien | un **point unique** octroyer/révoquer, fin du manuel |
| **Employé** (ex. Sophie) | demande un accès | self-service simple, suivre sa demande |
| **Manager / Role owner** | approuve | valider **vite et sûrement** (four-eyes) |
| **Développeur** (ex. Marc) | besoin d'admin **ponctuel** | l'activer **juste-à-temps**, pas de *standing admin* |
| **Partant** (leaver) | quitte l'organisation | ses accès **révoqués automatiquement** |
| **Authentik / ERPNext** (systèmes) | IdP + source RH | rester la **source de vérité**, jamais contournés |

## Les deux couches (à ne jamais confondre)

| Couche | Ce que c'est | Rôle |
|---|---|---|
| **ktayl-solution (l'IS)** | Le système d'information de l'assureur (infra + applications) | Le **contexte organisationnel** — l'« entreprise » et son infra. Le **commanditaire**. |
| **ktayl-IAM** | Le produit logiciel de gouvernance des accès | Le **livrable défendu** pour la certification RNCP39583 (cadré → conçu → piloté → maintenu). |

## Pourquoi chaque choix devient inévitable

Le récit rend les décisions **nécessaires**, pas arbitraires — la chaîne causale en un coup d'œil :

```mermaid
flowchart TD
    A["Assureur régulé<br/>ACPR · DORA · RGPD · ISO 27001"]
    B["IS 100% on-premise, souverain"]
    C["Zéro-trust / BYOD<br/>l'identité = le périmètre"]
    D["IdP auto-hébergé : Authentik<br/>(SSO pour tous)"]
    E["Gouvernance des accès ABSENTE<br/>(authentifié, pas autorisé)"]
    F["IAM cloud EXCLU<br/>données hors site · US CLOUD Act · risque ICT tiers DORA"]
    G["CONSTRUIRE la gouvernance sur Authentik<br/>→ ktayl-IAM"]
    H["La plateforme EST la preuve de conformité<br/>moindre privilège · four-eyes · audit · PIM JIT"]
    A --> B --> C --> D --> E --> F --> G --> H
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

## La valeur business (au-delà de la conformité)

La conformité est la contrainte ; mais ktayl-IAM crée aussi de la **valeur opérationnelle** — l'argument
qui rend le produit *attractif*, pas seulement *réglementaire* (cf. [recommandations Bloc 4](./bloc-4/recommandations.md)) :

| Gain | Détail |
|---|---|
| **Onboarding / offboarding automatisés** | une arrivée RH → *birthright* immédiat ; un départ → **tous les accès révoqués** par le balayage JML, sans geste manuel |
| **Fin de la gestion manuelle des accès** | plus de groupes Authentik édités à la main → **moins d'erreurs, moins de *toil*** IT, réconciliation anti-dérive |
| **Surface d'attaque réduite** | le **PIM juste-à-temps** supprime le *standing admin* ; moindre privilège par construction |
| **Audit à la demande** | *who-has-what* + export en **secondes** → le **coût d'un audit** chute (plus de collecte manuelle) |
| **Coût maîtrisé** | **0 licence, 0 abonnement par utilisateur**, self-hosted — vs un SaaS récurrent qui croît avec l'effectif |
| **Capacités de niveau entreprise** | PIM, recertification, SoD, SCIM **construits et évolutifs** → le produit gagne en attractivité (C4.3.1) |

## Un incident d'accès type (ce qu'un auditeur ACPR relèverait)

**La situation (avant ktayl-IAM).** Il y a huit mois, « Marc », développeur backend, a reçu un accès
**administrateur** à la base de données **Sinistres** — qui contient des **données de santé et financières
d'assurés** — pour résoudre un incident de production. L'octroi a été fait par un collègue sur un simple
« ok » en message, sans validation formelle. L'incident résolu, **l'accès n'a jamais été retiré**.

**Ce que l'auditeur ACPR relève** (revue des accès, cadre DORA / ISO 27001 / gouvernance Solvabilité II) :

| Constat | Exigence enfreinte |
|---|---|
| **Accès à privilège permanent et dormant** (8 mois, inutilisé) sur des données régulées | Moindre privilège — DORA (gestion des accès ICT), ISO 27001 A.5.15 / A.8.2 |
| **Octroi sur une seule validation**, par un pair, sans séparation des tâches | Four-eyes / SoD — DORA, ISO 27001 A.5.3 |
| **Pas de revue périodique** des accès (recertification) | DORA, ISO 27001 A.5.18 |
| **Pas de piste d'audit** : impossible de dire *qui a approuvé, quand, pourquoi* | Traçabilité / responsabilité — RGPD, ISO 27001 A.8.15 |

**La conséquence.** Observation d'audit + plan de remédiation sous surveillance de l'ACPR. Et surtout un
**risque réel** : si le compte de Marc est compromis, l'attaquant obtient directement la base Sinistres —
une **fuite de données de santé** (notification CNIL sous 72 h + sanction RGPD potentielle).

**Avec ktayl-IAM — le même scénario, gouverné :**

| Le contrôle | Ce qui se passe |
|---|---|
| **PIM juste-à-temps** | Marc est *éligible*, pas admin permanent. Il **active** pour une fenêtre bornée (motif obligatoire), ça **s'auto-expire** → **zéro accès dormant**. |
| **Double approbation (four-eyes)** | L'octroi exige le manager **et** le responsable du rôle ; jamais un pair seul ; **jamais soi-même**. |
| **Balayage départ/mutation + recertification** | Un accès qui survit à son besoin est **révoqué ou revu** automatiquement. |
| **Audit append-only + who-has-what** | *« Qui avait accès à Sinistres il y a 6 mois et qui l'a validé ? »* → **réponse immédiate, exportable**. |

**Le retournement.** Le même incident devient un **non-événement** : l'accès n'existe que le temps
nécessaire, il est **doublement validé**, **tracé**, et **expire seul**. C'est exactement ce que la
plateforme **démontre** à l'auditeur — elle ne *raconte* pas la conformité, elle la **prouve**.

## Le projet en chiffres (la rigueur, pas que le discours)

| Indicateur | Valeur |
|---|---|
| Modules backend (domaines métier) | **15** |
| Migrations de base versionnées | **22** |
| Décisions d'architecture tracées (ADR) | **20** |
| Tests automatisés backend | **230** (+ gate **axe / RGAA** côté frontend) |
| Couverture de tests (lignes, backend) | **≈ 70 %** |
| Épics de gouvernance (IGA-01 → 09) | **9** |
| Dernier épic livré (PIM, IGA-07) | **7 stories**, cœur **live-vérifié** sur Postgres réel |
| Contrôles de sécurité clés | double approbation · audit append-only · PIM JIT · cycle de vie JML · réconciliation |

→ Un **produit réel, testé et déployé** — pas une maquette. C'est ce qui distingue un livrable d'expert.

## Le pitch de 30 secondes (pour l'oral)

> « Un assureur supervisé par l'**ACPR**, donc un domaine régulé, avec un système d'information
> **entièrement on-premise et souverain** où l'identité est le périmètre. Tout est derrière un SSO maison,
> Authentik — mais une fois connecté, on atteint tout : il manquait la **gouvernance des accès**.
> Impossible de la confier à un IAM cloud sans **exfiltrer des données d'identité régulées** hors de notre
> juridiction (RGPD, CLOUD Act) ni créer une **dépendance ICT tierce** que DORA veut justement maîtrisée.
> Alors on l'a **construite** sur Authentik : ktayl-IAM — souveraine. Chaque octroi passe par une **double
> validation**, tout est **tracé**, et les accès privilégiés sont **temporaires**. La plateforme n'est pas
> seulement conforme : elle **est** la preuve de conformité. »

## Objections anticipées (la FAQ du récit)

Ce que le jury teste souvent **en premier** — la légitimité du projet lui-même :

| Objection probable | Réponse |
|---|---|
| « Pourquoi **construire** au lieu d'acheter un IAM mature ? » | Un IAM cloud exfiltre des données d'identité régulées (RGPD / CLOUD Act) et crée un **risque ICT tiers** (DORA) ; sur un IS on-premise souverain, construire sur Authentik est le choix cohérent. L'alternative d'achat (MidPoint) reste **tracée** comme repli (ADR-006). |
| « Le projet est **fictif** — quelle valeur ? » | L'organisation est le *contexte*, pas le livrable. Le **logiciel est réel** : il tourne, il est testé (230 tests), déployé, **live-vérifié**. Le fictif cadre un besoin réaliste ; le produit est tangible. |
| « Un projet **solo**, est-ce crédible pour un rôle d'expert ? » | Le candidat **incarne les rôles** (SA/TL/BE/DO/SEC/QA) via une **RACI** ; la **documentation-as-code + les ADR** garantissent qu'aucune décision ne vit dans une seule tête — reprenable par n'importe qui. |
| « **Réinventer** un IAM, n'est-ce pas inutile ? » | On ne réinvente **ni l'authentification** (déléguée à Authentik) **ni l'IdP**. On construit **uniquement la couche de gouvernance manquante** — un périmètre délimité, pas un IAM complet. |
| « Est-ce **benchmarké** ou naïf ? » | Benchmarké sur le **modèle de référence entreprise** (Entra / grands assureurs) : JML → provisioning → SSO/MFA → demande → recertification → départ → identité d'agent. Le PIM reprend le pattern *eligible → active* d'Entra P2. |
| « Comment **prouvez-vous** que ça marche ? » | CI verte (lint + build + tests) sur chaque PR + **vérification live** sur le vrai Postgres (ex. cœur PIM : éligible → activer → expirer = PASS) + un **QA gate** avant prod. |

## Glossaire (pour un jury mixte)

| Terme | Définition courte |
|---|---|
| **IAM** (Identity & Access Management) | Gestion des **identités et des accès** : qui est qui, qui a quel droit. |
| **IGA** (Identity Governance & Administration) | La **gouvernance** des accès : demande, approbation, recertification, audit (ce que construit ktayl-IAM). |
| **IdP** (Identity Provider) | Le **fournisseur d'identité** (ici **Authentik**) : il authentifie et applique l'accès au login. |
| **SSO** (Single Sign-On) | **Authentification unique** : une seule connexion pour toutes les applications. |
| **Provisioning** | **Création/mise à jour automatique** d'un accès (ici, écrire le groupe Authentik). |
| **Four-eyes / double approbation** | **Deux valideurs distincts** avant tout octroi (séparation des tâches, jamais soi-même). |
| **JML** (Joiner-Mover-Leaver) | Le **cycle de vie** d'une identité : arrivée / mutation / départ. |
| **PIM** (Privileged Identity Management) | Gestion des **accès à privilège** : éligible → activation bornée → **auto-expiration**. |
| **JIT** (Just-In-Time) | **Juste-à-temps** : l'accès n'existe que le **temps nécessaire**. |
| **Zéro-trust** | **Ne jamais faire confiance par défaut** ; vérifier l'identité à chaque accès. |
| **BYOD** (Bring Your Own Device) | Appareils **personnels**, pas de poste managé → l'identité devient le périmètre. |
| **Moindre privilège** | Chaque identité n'a que les droits **strictement nécessaires**. |
| **Who-has-what** | La vue **« qui a accès à quoi »** — la preuve d'audit exportable. |
| **DORA** | *Digital Operational Resilience Act* — **résilience opérationnelle numérique** du secteur financier (UE). |
| **ACPR** | Autorité de contrôle prudentiel et de résolution — **régulateur des assureurs français** (Banque de France). |

## Du récit aux 4 blocs (RNCP39583)

Le même projet raconte les **quatre blocs** du titre — le récit est le fil conducteur, chaque bloc en
prouve une facette :

| Facette du récit | Bloc défendu | Épreuve | Compétences |
|---|---|---|---|
| **Cadrer** le besoin : contexte régulé & souverain, parties prenantes, faisabilité, build vs buy, risques, charge, budget, architecture | **Bloc 1 — Cadrer** | 🎤 oral 45' | C1.1 → C1.6 |
| **Concevoir & développer** : architecture, prototype, tests, OWASP, RGAA, versioning, recette, bogues, manuels **+ le code** | **Bloc 2 — Concevoir** | 📄 écrit 30 p + code | C2.1 → C2.4 |
| **Coordonner & piloter** : méthodo BMAD, planning/sprints, suivi & indicateurs, arbitrages, management, comptes rendus **+ démo live** | **Bloc 3 — Coordonner** | 🎤 oral 45' + démo | C3.1 → C3.4 |
| **Maintenir** : dépendances, supervision, anomalies, correctifs, recommandations, journal des versions, support | **Bloc 4 — MCO** | 📄 écrit 20 p | C4.1 → C4.3 |

→ Un **seul récit cohérent** traverse les quatre épreuves : c'est ce qui donne au jury le sentiment d'un
projet maîtrisé de bout en bout, pas de quatre dossiers juxtaposés.

## Où ce récit est décliné

- **Bloc 1 (cadrage)** : [analyse de la demande](./bloc-1/analyse-demande.md) · [audit de l'existant](./bloc-1/audit-existant.md) · [étude comparative](./bloc-1/etude-comparative.md) · [parties prenantes](./bloc-1/parties-prenantes.md).
- **Bloc 2 (concevoir)** : [conception & architecture](./bloc-2/conception-prototype.md).
- **Bloc 3 (piloter)** : [script oral](./bloc-3/script-oral.md) · [arbitrage](./bloc-3/arbitrage.md).
- **Bloc 4 (MCO)** : [recommandations](./bloc-4/recommandations.md).
