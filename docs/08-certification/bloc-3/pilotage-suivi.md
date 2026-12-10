---
sidebar_position: 2
title: Pilotage — outil de suivi, tableaux de bord, indicateurs
---

# Pilotage de l'avancement : outil de suivi, tableaux de bord et indicateurs

> **Artefact Bloc 3 — issue `#69`.** Couvre **C3.2.1** (⛔ éliminatoire). Critères de la grille : *l'outil
> de suivi est en adéquation avec le projet et la méthodologie ; les indicateurs sont mesurables et
> quantifiables (délais, coûts, avancement) ; les tableaux de bord intègrent l'avancement, les coûts, les
> délais, les risques et les RH.*

## 1. Outil de suivi (en adéquation avec la méthodologie)

L'outil de pilotage est le **GitHub Project** du produit (board #1), couplé aux **issues** et aux **PR** du
dépôt. Il est **nativement compatible** avec la méthode Agile/itérative :

| Besoin de pilotage | Comment le board y répond |
|---|---|
| Suivre les stories d'un sprint | colonnes de **statut** (Backlog → In Progress → In Review → Done) |
| Relier le travail au code | chaque issue est **liée à sa PR** (traçabilité code ↔ tâche) |
| Prioriser | champ **Priorité** (P1–P5) + **Kind** (Epic/Story/Bug) |
| Visualiser la charge | **estimations** (points) par story |

Chaque livrable de certification est lui-même une **issue** sur ce board (Blocs 1→4) : le pilotage du
projet **et** de sa certification est unifié.

## 2. Indicateurs mesurables (délais, coûts, avancement, risques, RH)

| Indicateur | Mesure | Cible / seuil |
|---|---|---|
| **Avancement** | stories *Done* / total du sprint | 100 % du **MVP** par sprint |
| **Délais** | jalons de fin de sprint tenus | écart ≤ 1 sprint |
| **Coûts** | charge réelle (j/h) vs estimée | écart ≤ 20 % |
| **Qualité** | couverture de tests + CI verte | lignes ≥ 50 % ; CI 100 % verte |
| **Risques** | risques ouverts vs mitigés (cf. [risques Bloc 1](../bloc-1/risques.md)) | 0 risque critique non mitigé |
| **RH / charge** | charge d'une personne (solo) | pas de surcharge (périmètre mince) |

## 3. Tableau de bord — avancement (delivered vs planned)

Extrait **réel** du suivi de fin de sprint v3 (cycle de vie JML), tel que consigné dans la
[rétrospective](./comptes-rendus.md) :

| Story | Prévu | Livré | Verdict |
|---|---|---|---|
| S014 birthright | champ `accessClass` + profil | groupe birthright `Workplace Users` | ✅ fait (simplifié) |
| S015 intake RH | webhook signé | **NATS JetStream** (HMAC, durable) | ✅ fait (ré-architecturé) |
| S016 joiner | auto-grant birthright | + **création user Authentik + mailbox** | ✅ fait (élargi) |
| S017 leaver | révocation à l'événement | **sweep planifié** (date de départ) | ✅ fait (affiné) |
| S018 mover | recompute + recert | attributs seulement | 🟡 différé |
| S019 fan-out | n8n → GLPI + mail | mécanisme live, trigger différé | 🟡 partiel |
| S020 drift RH↔IT | détection ghost-accounts | non construit | 🔴 différé |

**Lecture :** le **MVP (S014–S017) = 100 % livré + live en prod** ; le reste (S018–S020) est **différé tel
que le plan l'avait dimensionné** (epic sur 2 sprints). Aucune story du MVP n'a été abandonnée.

## 4. Tableau de bord — qualité & délais (preuves)

| Indicateur | Valeur mesurée (v3) |
|---|---|
| Tests unitaires | **98 tests backend verts** (module lifecycle) |
| Contrat HMAC | prouvé **byte-identique** au producteur Python (vecteur golden) |
| QA live (dev) | boot propre, consommateur correctement désactivé sur dev |
| Promotion prod | `9fd06f1 → a7c17b4` via Kargo → PR CODEOWNERS (#1632) → ArgoCD Synced/Healthy |

## 5. Communication des indicateurs

Les indicateurs sont **communiqués** à la clôture de chaque sprint via la **rétrospective d'epic-boundary**
(un compte-rendu basé sur preuves — cf. [comptes-rendus](./comptes-rendus.md)), qui sert de **point de
validation** avant d'ouvrir le sprint suivant.

## 6. Couverture de la compétence C3.2.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Outil de suivi en adéquation avec projet + méthodologie | §1 (GitHub Project + issues/PR, Agile) |
| Indicateurs mesurables et quantifiables (délais, coûts, avancement) | §2 (tableau d'indicateurs) |
| Tableaux de bord : avancement, coûts, délais, risques, RH | §2 + §3 (delivered vs planned) + §4 (preuves) |
