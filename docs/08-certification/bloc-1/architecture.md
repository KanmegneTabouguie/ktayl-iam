---
sidebar_position: 10
title: Schémas d'architecture logicielle
---

# Schémas de l'architecture logicielle proposée

> **Artefact Bloc 1 — issue `#59`.** Couvre **C1.5**. Critères de la grille : *l'architecture est
> schématisée et légendée (formes, flèches, couleurs, positions) ; elle répond aux exigences des parties
> prenantes et aux contraintes ; elle est adaptée au système et à l'infrastructure ; le formalisme de
> modélisation est justifié ; les interactions avec les systèmes informatiques sont explicitées ;
> l'architecture est maintenable, sécurisée, extensible et prend en compte son impact environnemental.*

## 1. Formalisme retenu (justifié)

Le formalisme est le **modèle C4** (vue « conteneurs ») — standard de facto de la description
d'architecture logicielle. Choix justifié : il distingue proprement **frontière de système**,
**conteneurs**, **systèmes externes** et **relations labellisées** (technologie + but), avec une **légende**
explicite — exactement ce qu'exige la grille (formes, flèches, couleurs, positions). Il est plus lisible
qu'un diagramme UML de déploiement pour un auditoire mixte (client + technique).

## 2. Diagramme de conteneurs (C4 — légendé)

![Architecture de ktayl-IAM — diagramme de conteneurs (modèle C4), légende incluse](./img/diagram-architecture-c4.png)

## 3. Positionnement (où vit l'enforcement)

```
   Employés ──login (SSO)──► Authentik ─────────────────► chaque app (les groupes filtrent l'accès)
                                 ▲   (IdP · annuaire · enforcement)
                                 │  API Authentik : créer/mettre à jour groupes + appartenances (ÉCRITURE)
                                 │  lire l'annuaire des employés                                (LECTURE)
   Admin / app owner / approver  │
        │  navigateur (SSO)      │
        ▼                        │
   ┌─────────────────────────────┴───────────────────────────┐
   │  ktayl-IAM — plateforme de gouvernance des accès         │
   │  API NestJS + UI Next.js + PostgreSQL                    │
   │  source de vérité : App ▸ Rôle ▸ Assignation ▸ audit     │
   └─────────────────────────────┬───────────────────────────┘
                                 ▼  gouverne d'abord : Homer + apps gated
```

## 4. Interactions avec les systèmes informatiques

| Interaction | Sens | But |
|---|---|---|
| ktayl-IAM → **Authentik** | écriture | créer/mettre à jour groupes + appartenances (provisioning) |
| ktayl-IAM → **Authentik** | lecture | lister l'annuaire des utilisateurs |
| **ERPNext HR** → ktayl-IAM | événement (entrant) | **SoR RH** : événements **JML** (matricule, **manager** pour le four-eyes, engagement + dates) |
| ktayl-IAM → **n8n** | événement (sortant) | émettre `onboarded` (collaborateur externe) — n8n crée le *worker* non-payroll + writeback |
| **n8n** → **ERPNext HR** | écriture | créer le worker non-payroll puis renvoyer la référence à IAM |
| **Authentik** → applications | enforcement | les groupes filtrent l'accès au login |
| ktayl-IAM → **Resend** (cible) | notification | prévenir les approbateurs (manager/role owner) + le demandeur par email |

**Point clé :** la plateforme est **hors du chemin de connexion** — elle *décide et provisionne*, Authentik
*applique*. Si la plateforme tombe, les accès déjà octroyés fonctionnent toujours.

### Flux dynamique : la double approbation (diagramme d'activité)

Vue **comportementale** du flux de gouvernance central — la **double approbation (four-eyes)** : les deux
legs (manager + role owner) sont **indépendants** ; **un seul refus** rejette la demande ; le provisioning
Authentik n'a lieu **qu'après les deux approbations** (jamais sur une seule), et pas d'auto-approbation.

![Diagramme d'activité du workflow de double approbation (four-eyes)](./img/diagram-four-eyes-activity.png)

## 5. Pourquoi un seam n8n plutôt qu'une intégration directe

L'écriture vers ERPNext passe **délibérément par n8n** (émission d'un événement), et **non par un appel
direct** depuis le code de ktayl-IAM. Ce n'est pas un détail d'implémentation mais un **choix
d'architecture** justifié par quatre raisons :

| # | Raison | Ce qu'une intégration directe coûterait |
|---|---|---|
| 1 | **Frontière de responsabilité** | ktayl-IAM est la plateforme de **gouvernance des accès**, pas un connecteur RH. Un client ERPNext *dans* IAM en ferait une source de vérité RH qu'il n'est pas (règle : IAM écrit son propre plan, jamais ERPNext). |
| 2 | **Sécurité / surface d'attaque** | IAM est une **cible de haute valeur** (il octroie des accès). Y loger un **identifiant ERPNext + un egress** vers la RH/finance élargirait sa surface : une compromission d'IAM donnerait aussi ERPNext. Avec n8n, le secret ERPNext **ne vit pas** dans le composant critique. |
| 3 | **Résilience / découplage** | Un appel **direct et synchrone** rendrait le chemin d'IAM dépendant de la **disponibilité d'ERPNext**. L'**événement asynchrone** découple : IAM émet et continue ; n8n consomme quand il peut (idempotence + retry). |
| 4 | **Évolutivité** | Le **contrat stable est l'événement** : n8n peut être remplacé plus tard par une brique d'intégration gouvernée **sans toucher à IAM**. Le mapping est low-code (éditer le workflow, pas redéployer IAM). On *compose* un pattern déjà en place (ERPNext↔n8n par webhook), on ne rebâtit pas. |

**Compromis assumé.** n8n ajoute une pièce mobile de plus et impose de **sécuriser le seam** : l'événement
est **signé (HMAC)** et le writeback passe par un endpoint **gardé par clé de service** (fail-closed). Le
gain (frontière nette, moindre surface d'attaque, découplage) dépasse ce coût. **Déclencheur de
révision :** des intégrations transactionnelles fortes ou nombreuses justifieraient une brique
d'intégration dédiée — **le contrat événementiel, lui, ne changerait pas**.

## 6. Réponse aux exigences et aux contraintes

| Qualité | Comment l'architecture y répond |
|---|---|
| **Maintenable** | monolithe **modulaire** (un domaine = un module), injection de dépendances, une base |
| **Sécurisée** | une seule frontière d'écriture vers Authentik (module `sync`), jeton à moindre privilège, audit inaltérable, default-deny egress |
| **Extensible** | nouveaux domaines = nouveaux **modules** (externes, comptes de service, PIM, SCIM) sans toucher au reste |
| **Adaptée à l'infra** | conteneur unique + une PostgreSQL, rentre dans le quota self-hosted |
| **Impact environnemental** | empreinte minimale (pas de serveur dédié, image unique, pas d'agent sur poste) |

## 7. Couverture de la compétence C1.5 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Architecture schématisée et légendée ; formalisme justifié | §1 + §2 (C4 légendé) |
| Répond aux exigences PP + contraintes ; adaptée au système et à l'infra | §6 |
| Interactions SI explicitées + **choix d'intégration argumenté** | §3 + §4 + §5 (seam n8n) |
| Maintenable / sécurisée / extensible ; impact environnemental | §6 |
