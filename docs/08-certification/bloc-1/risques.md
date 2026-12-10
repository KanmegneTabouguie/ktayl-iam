---
sidebar_position: 5
title: Cartographie des risques & indicateurs
---

# Cartographie des risques et indicateurs de contrôle

> **Artefact Bloc 1 — issue `#54`.** Couvre **C1.2.3**. Critères de la grille : *les risques techniques et
> fonctionnels sont cartographiés et priorisés dans un référentiel (perte de données, interruption,
> dégradation, sécurité) ; un référentiel d'évaluation et de suivi des incidents est élaboré ; les
> indicateurs de contrôle sont explicités.*

## 1. Référentiel d'évaluation (échelle de criticité)

La criticité = **Probabilité × Impact** (échelle 1 à 3) :

| | Impact faible (1) | Impact moyen (2) | Impact fort (3) |
|---|---|---|---|
| **Probabilité forte (3)** | 3 — Moyen | 6 — Élevé | **9 — Critique** |
| **Probabilité moyenne (2)** | 2 — Faible | 4 — Moyen | 6 — Élevé |
| **Probabilité faible (1)** | 1 — Faible | 2 — Faible | 3 — Moyen |

## 2. Cartographie des risques (priorisée)

Issue du [threat model STRIDE-lite](../../02-architecture/threat-model.md). Une plateforme qui **octroie des
accès** est une cible de haute valeur → les risques de sécurité dominent.

| # | Catégorie | Risque | P | I | Criticité | Mitigation | Indicateur |
|---|---|---|:-:|:-:|:-:|---|---|
| R1 | Sécurité (élévation) | **Auto-approbation** (le demandeur approuve son propre rôle) | 2 | 3 | **6 Élevé** | requester ≠ approver côté serveur ; four-eyes ; réassignation du leg | taux de demandes auto-approuvées = **0** |
| R2 | Sécurité (usurpation) | **Mauvais manager** approuve (relation falsifiée) | 2 | 3 | **6 Élevé** | manager résolu depuis **ERPNext HR**, jamais depuis la requête | écarts manager requête ↔ HR |
| R3 | Sécurité (élévation) | **Jeton Authentik compromis** → octroi de n'importe quel groupe | 1 | 3 | 3 Moyen | jeton à moindre privilège, ESO→Vault, rotation, egress restreint | tentatives d'accès hors périmètre |
| R4 | Dégradation | **Dérive** : un groupe Authentik modifié à la main (hors plateforme) | 2 | 2 | **4 Moyen** | **réconciliation** planifiée détecte + corrige + alerte | nombre de dérives détectées/corrigées |
| R5 | Perte de données | **Base d'assignations** altérée ou perdue | 1 | 3 | 3 Moyen | accès base restreint, audit, **sauvegarde** (RPO ≤ 24 h), restauration testée | succès des sauvegardes ; RPO |
| R6 | Interruption | Indisponibilité de la plateforme | 2 | 1 | 2 Faible | **pas de couplage au chemin de connexion** : les accès déjà octroyés fonctionnent | disponibilité sonde `/health` |
| R7 | Sécurité (divulgation) | Fuite du **who-has-what** (carte de tous les accès) | 1 | 3 | 3 Moyen | réservé admin/auditeur ; non exposé aux utilisateurs | accès non autorisés au journal |
| R8 | Sécurité (répudiation) | « Je n'ai jamais approuvé ça » | 1 | 2 | 2 Faible | audit **inaltérable** et attribuable de chaque étape | complétude de l'audit |
| R9 | Projet / charge | **Sous-estimation** de la charge (produit réel) | 2 | 2 | **4 Moyen** | découpage en epics + tranches fines (v1 mince d'abord) | écart charge estimée ↔ réelle |
| R10 | Supply chain | Dépendance malveillante dans l'app | 1 | 3 | 3 Moyen | cosign + SBOM + Trivy (gate CRITICAL), deps épinglées | vulnérabilités CRITICAL = 0 |

## 3. Référentiel de suivi des incidents

| Champ | Description |
|---|---|
| Identifiant | numéro d'incident / issue |
| Risque associé | R1–R10 |
| Détection | source (audit, réconciliation, supervision, alerte) |
| Gravité | criticité recalculée au moment de l'incident |
| Action corrective | mesure appliquée |
| Indicateur impacté | l'indicateur de contrôle concerné |
| Statut | ouvert / en cours / clos |

Ce référentiel est **opérationnalisé au Bloc 4** (consignation + traitement des anomalies, supervision).

## 4. Indicateurs de contrôle (explicités)

| Indicateur | Seuil / cible | Finalité |
|---|---|---|
| Demandes auto-approuvées | **0** (bloquant) | prouver la séparation des tâches (R1) |
| Dérives détectées vs corrigées | 100 % corrigées | prouver l'anti-dérive (R4) |
| Succès des sauvegardes / RPO | 100 % · ≤ 24 h | prouver la résilience données (R5) |
| Disponibilité (sonde `/health`) | surveillance continue | prouver la disponibilité (R6) |
| Vulnérabilités CRITICAL | **0** | prouver la chaîne d'appro (R10) |
| Écart charge estimée ↔ réelle | ≤ 20 % | piloter le risque projet (R9) |

## 5. Couverture de la compétence C1.2.3 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Risques cartographiés et priorisés (perte de données, interruption, dégradation, sécurité) | §2 (R1–R10, colonnes catégorie + criticité) |
| Référentiel d'évaluation + suivi des incidents | §1 (échelle) + §3 (fiche de suivi) |
| Indicateurs de contrôle explicités | §4 |
