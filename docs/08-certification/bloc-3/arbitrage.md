---
sidebar_position: 3
title: Cas d'arbitrage
---

# Cas d'arbitrage rencontré au cours du projet

> **Artefact Bloc 3 — issue `#70`.** Couvre **C3.2.2**. Critères de la grille : *la problématique qui
> nécessite un arbitrage est exposée avec ses conséquences ; les différentes options possibles sont
> détaillées ; la décision d'arbitrage est argumentée et permet de résoudre la problématique.*

## 1. Le cas principal — intake des événements RH : NATS ou webhook ?

### Problématique (et ses conséquences)

Au sprint **v3 (cycle de vie JML)**, il fallait faire **entrer les événements RH** (arrivée / mutation /
départ) depuis ERPNext vers ktayl-IAM pour provisionner/révoquer les accès. Le plan de sprint
**recommandait un webhook signé** (`POST /api/lifecycle/events`) + une réconciliation par *polling*.

**Conséquences d'un mauvais choix :** un intake **non fiable** = des arrivées non provisionnées ou des
départs non révoqués → **accès orphelins** (le risque d'audit le plus grave pour un IAM). Il fallait un
transport **durable, ordonné et rejouable**, sans réconciliation fragile faite main.

### Options (logigramme d'aide à la décision)

```mermaid
flowchart TD
    Q["Comment faire entrer les événements RH ?"]
    Q --> A["Option A : Webhook signé + poll-reconcile"]
    Q --> B["Option B : NATS JetStream (HMAC, durable)"]
    A --> A1{"Livraison garantie\nordonnée + rejouable ?"}
    A1 -- Non : à coder à la main --> A2["Réconciliation par polling\n= code bespoke + fragile"]
    B --> B1{"Bus déjà en place\n+ durable natif ?"}
    B1 -- Oui : JetStream --> B2["Idempotence + self-heal\nFOURNIS par le bus"]
    A2 --> D["Décision"]
    B2 --> D
    D --> R["Retenu : Option B (NATS)\nsignée HMAC"]
```

| Critère | A — Webhook + poll | B — NATS JetStream |
|---|:--:|:--:|
| Livraison durable / rejouable | à coder (poll-reconcile) | **native** |
| Ordonnancement par sujet | non garanti | **oui** |
| Infra déjà en place | non | **oui** (bus NATS durci) |
| Authenticité de l'événement | signature | **signature HMAC** |
| Pièces mobiles | 1 (HTTP) | 2 (bus) |

### Décision argumentée

> **Retenu : l'option B (NATS JetStream, événements signés HMAC)** — l'alternative documentée du plan, pas
> sa recommandation.

**Pourquoi :** la plateforme **exploite déjà** un bus NATS durci ; JetStream fournit **gratuitement** la
livraison durable, ordonnée et rejouable — donc les critères d'idempotence et d'auto-réparation du plan
**viennent du bus**, pas d'un code maison. La signature HMAC du corps couvre le « rejeter un événement
falsifié ». **Compromis accepté :** une pièce mobile de plus qu'un POST direct, mais on **supprime** la
réconciliation par polling que le webhook imposait. Résultat **prouvé** : 98 tests verts, contrat HMAC
byte-identique au producteur, consommateur durable live en prod (cf. [comptes-rendus](./comptes-rendus.md)).

## 2. Autres arbitrages tracés (synthèse)

Chaque décision structurante est tracée dans un **ADR** (Architecture Decision Record) — l'outil
d'arbitrage du projet :

| Arbitrage | Options | Décision | Trace |
|---|---|---|---|
| Construire ou acheter l'IGA | build sur mesure / MidPoint / Entra | **build** (adéquation + souveraineté) | ADR-006 |
| Birthright : champ ou groupe | `accessClass` par rôle / groupe Authentik | **groupe** (même contrôle, moins de schéma) | delta D-A |
| Départ : immédiat ou planifié | révoquer à l'événement / sweep daté | **sweep daté** (colle au fonctionnement RH) | delta D-D |
| Collaborateur externe : vendor ou worker | `supplier_ref` / worker non-payroll | **worker** (la personne n'est pas un fournisseur) | ADR-012 |

## 3. Couverture de la compétence C3.2.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Problématique d'arbitrage exposée avec ses conséquences | §1 (intake RH + risque d'accès orphelin) |
| Options possibles détaillées | §1 (logigramme + table A/B) + §2 |
| Décision argumentée et résolvant la problématique | §1 (décision + preuves) + §2 (ADR) |
