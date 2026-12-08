---
sidebar_position: 7
title: Problème résolu avec le support client
---

# Problème résolu avec le support client

> **Livrable Bloc 4 — issue `#33`.** Couvre **C4.3.3**. Critères de la grille : *le contexte du retour
> client est décrit et le problème est expliqué ; la résolution apportée est décrite ; la contribution
> des parties prenantes est expliquée.*

## 1. Contexte et parties prenantes

Dans le cadrage de ktayl-IAM, le **client** est l'organisation **ktayl-solution IS** (l'assureur), et le
canal de support met en jeu plusieurs parties prenantes de la gouvernance des accès :

| Partie prenante | Rôle dans l'incident |
|---|---|
| **Collaborateur** (demandeur) | signale le problème : un accès approuvé n'apparaît pas |
| **Manager** / **Role owner** | approbateurs du four-eyes concernés |
| **Équipe IT / support** | reçoit le ticket, qualifie et coordonne |
| **Candidat (Expert développeur)** | diagnostique et corrige côté logiciel |

## 2. Le problème (retour client)

> *« J'ai bien reçu la confirmation que ma demande d'accès à l'application a été approuvée par mon manager
> et le responsable du rôle, mais je ne retrouve pas le groupe correspondant dans mon espace, et
> l'application m'est toujours refusée. »*

**Explication technique du problème.** La demande était bien passée par les **deux** approbations
(four-eyes), mais l'appartenance au groupe Authentik n'était pas visible côté utilisateur. L'analyse a
relié ce symptôme au défaut d'**idempotence du provisioning** (anomalie `IGA-SYNC-DUP`,
[consignée](./consignation-anomalies.md)) : l'état réel des appartenances Authentik et l'état désiré des
grants gouvernés pouvaient **diverger**, l'écriture d'octroi n'étant pas fiable sur une réconciliation
rejouée.

## 3. Résolution apportée

| Étape | Action | Partie prenante |
|---|---|---|
| **Qualification** | ticket consigné en issue + fiche (repro, sévérité majeure) | IT / support |
| **Diagnostic** | écart état désiré ↔ état réel des appartenances Authentik | candidat |
| **Correctif** | synchronisation **idempotente** via réconciliateur (n'écrit que le delta) ; vue `/me/access` fusionnant grants gouvernés + groupes Authentik live pour rendre l'état **lisible** par le collaborateur | candidat |
| **Vérification** | correctif validé par la CI + contrôle sur le prototype en fonctionnement (l'accès apparaît dans `/me/access`) | candidat + demandeur |
| **Clôture** | confirmation au collaborateur que l'accès est effectif | IT / support |

**Contribution des parties prenantes.** Le **collaborateur** a fourni le contexte de reproduction (quelle
demande, quel rôle) ; les **approbateurs** ont confirmé que le four-eyes avait bien abouti, ce qui a
orienté le diagnostic vers le **provisioning** plutôt que vers le workflow d'approbation ; l'**IT** a
centralisé et qualifié le ticket ; le **candidat** a produit le correctif et l'a fait valider. La
résolution est donc **collaborative** : chaque partie a réduit le champ d'investigation.

## 4. Effet durable

Au-delà du cas, la correction a rendu la vue **`/me/access`** source de vérité lisible pour le
collaborateur (grants gouvernés + appartenances live fusionnés), ce qui **prévient la récurrence** de ce
type de ticket : l'utilisateur voit désormais directement l'état réel de ses accès.

## 5. Couverture de la compétence C4.3.3 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Contexte du retour client + explication du problème | §1 (parties prenantes) + §2 (symptôme + cause) |
| Résolution apportée décrite | §3 (étapes : qualification → correctif → vérification → clôture) |
| Contribution des parties prenantes expliquée | §3 (dernier paragraphe) — chacune a réduit le champ d'investigation |
