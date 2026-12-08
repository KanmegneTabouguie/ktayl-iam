---
sidebar_position: 0
title: "⭐ STATUS — où j'en suis (lire en premier)"
---

# ⭐ STATUS — tableau de bord de la certification

> **À LIRE EN PREMIER à chaque reprise (humain ou agent).** Ce fichier est la **source de vérité** de
> l'avancement. Pour reprendre : lis ce tableau + la dernière entrée du [JOURNAL](./JOURNAL.md), puis le
> [GitHub Project #1](https://github.com/users/KanmegneTabouguie/projects/1). Zéro re-compréhension.
>
> **Discipline (Definition of Done) :** à chaque livrable → ① mettre à jour la ligne ici · ② ajouter une
> ligne au JOURNAL · ③ fermer l'issue GitHub. Les trois restent synchronisés.

**Légende :** ✅ fait · 🟦 en cours / en PR · ⬜ à faire · ⛔ = compétence **éliminatoire** (si une seule
non-acquise → bloc raté).
**Validation :** un bloc est validé si **≥ 50 % des compétences acquises ET aucune éliminatoire manquante**. Certification = 4 blocs validés.

## 🎯 Prochaine étape immédiate
> **Bloc 2 TERMINÉ** (dossier assemblé, `#17` ✅). Prochain : **Bloc 4 — MCO** (écrit 20 p, réutilise
> beaucoup l'existant : CI/CD, audit, supervision, roadmap) — reco — ou **Bloc 1 — Cadrer** (oral).

## Vue d'ensemble

| Bloc | Épreuve | Éliminatoires | Avancement |
|---|---|---|---|
| **1 — Cadrer** | 🎤 Oral 45' + support | 5 | ⬜ non démarré |
| **2 — Concevoir & développer** | 📄 Écrit 30 p + code | 4 → **tous faits** | 🟦 ~90 % (reste : assemblage #17) |
| **3 — Coordonner & piloter** | 🎤 Oral 45' + démo | 3 | ⬜ non démarré |
| **4 — MCO** | 📄 Écrit 20 p | 3 | ⬜ non démarré |

---

## Bloc 2 — Concevoir & développer 📄

| Compétence | ⛔ | Livrable | Issue | Statut |
|---|:--:|---|---|---|
| C2.1.1 Env. déploiement/test + perf/qualité | | [ci-cd-protocol](./bloc-2/ci-cd-protocol.md) | #8 | ✅ |
| C2.1.2 Intégration continue | | [ci-cd-protocol](./bloc-2/ci-cd-protocol.md) | #8 | ✅ |
| C2.2.1 Prototype (ergonomie, sécurité) | ⛔ | [conception-prototype](./bloc-2/conception-prototype.md) | #9 | ✅ |
| C2.2.2 Tests unitaires | ⛔ | [tests-unitaires](./bloc-2/tests-unitaires.md) | #10 | ✅ |
| C2.2.3 Dev sécurisé (OWASP) | ⛔ | [owasp-top10](./bloc-2/owasp-top10.md) | #11 | ✅ |
| C2.2.3 Accessibilité (RGAA) | ⛔ | [accessibilite-rgaa](./bloc-2/accessibilite-rgaa.md) | #12 | ✅ |
| C2.2.4 Déploiement progressif + historique versions | | [versioning](./bloc-2/versioning.md) | #13 | ✅ |
| C2.3.1 Cahier de recettes | ⛔ | [cahier-de-recettes](./bloc-2/cahier-de-recettes.md) | #14 | ✅ |
| C2.3.2 Plan de correction des bogues | | [plan-correction-bogues](./bloc-2/plan-correction-bogues.md) | #15 | ✅ |
| C2.4.1 Manuels (déploiement/utilisation/MàJ) | | [manuels](./bloc-2/manuels.md) | #16 | ✅ |
| — Assemblage du dossier ≤ 30 p + vérif éliminatoires | | `certificationdoc/Dossier-Bloc2-ktayl-iam.docx` | #17 | ✅ |

**Bloc 2 TERMINÉ — éliminatoires 4/4 ✅ + dossier assemblé** (page de garde encadrée · sommaire · 12 sections · annexes · pagination).
*(⚠ candidat : vérifier ≤ 30 p dans Word + exporter en PDF pour le dépôt.)*

---

## Bloc 1 — Cadrer 🎤 *(non démarré)*

| Compétence | ⛔ | Livrable attendu | Statut |
|---|:--:|---|---|
| C1.1.1 Cartographie des parties prenantes | ⛔ | carto acteurs | ⬜ |
| C1.1.2 Analyse de la demande / objectifs / enjeux | | (réutilise brief + prd) | ⬜ |
| C1.2.1 Cartographie opportunités/menaces (SWOT) | | SWOT | ⬜ |
| C1.2.2 Faisabilité technique + audit de l'existant | ⛔ | audit de l'existant | ⬜ |
| C1.2.3 Cartographie des risques + indicateurs | | registre de risques | ⬜ |
| C1.3.1 Veille technique/techno/réglementaire | | synthèse de veille | ⬜ |
| C1.3.2 Étude comparative des solutions techniques | ⛔ | étude comparative (réutilise ADR-006/001) | ⬜ |
| C1.4.1 Évaluation de la charge | ⛔ | estimation jours-homme | ⬜ |
| C1.4.2 Coûts + budget prévisionnel | | budget | ⬜ |
| C1.5 Modélisation de l'architecture logicielle | | schémas (réutilise solution-architecture) | ⬜ |
| C1.6 Préconisation + argumentaire | ⛔ | le discours oral + deck | ⬜ |

**+ à prévoir :** support de présentation (deck) · répétition oral (45' = 30' + 15').

---

## Bloc 3 — Coordonner & piloter 🎤 *(non démarré)*

| Compétence | ⛔ | Livrable attendu | Statut |
|---|:--:|---|---|
| C3.1 Planifier (méthodo + planning + ressources) | ⛔ | méthodo BMAD + planning + board #17 | ⬜ |
| C3.2.1 Piloter l'avancement (outil + indicateurs) | ⛔ | board + indicateurs | ⬜ |
| C3.2.2 Arbitrages | | cas d'arbitrage (ex. ADR-006) | ⬜ |
| C3.3.1 Piloter l'équipe (management, handicap, multiculturel) | | style managérial + outils | ⬜ |
| C3.3.2 Besoins en compétences + plan de dev | | grille + plan | ⬜ |
| C3.4.1 Comptes rendus + points de validation + satisfaction | | CR + indicateurs | ⬜ |
| C3.4.2 Démonstration | ⛔ | démo live du logiciel | ⬜ |

**+ à prévoir :** deck + script de démo + checklist de répétition. **Cadrage** : l'IS ktayl-solution = commanditaire, les 15 rôles = équipe simulée.

---

## Bloc 4 — MCO 📄 *(non démarré)*

| Compétence | ⛔ | Livrable attendu | Statut |
|---|:--:|---|---|
| C4.1.1 MàJ des dépendances | | processus (Dependabot/Renovate) | ⬜ |
| C4.1.2 Système de supervision + alerte | ⛔ | description supervision | ⬜ |
| C4.2.1 Consignation des anomalies | ⛔ | processus + fiche exemple | ⬜ |
| C4.2.2 Créer/déployer un correctif | | traitement d'une anomalie (CI/CD) | ⬜ |
| C4.3.1 Axes d'amélioration | | recommandations (roadmap IGA-07/08/09) | ⬜ |
| C4.3.2 Journal des versions | ⛔ | CHANGELOG | ⬜ |
| C4.3.3 Collaboration support client | | cas résolu avec support | ⬜ |

**+ à prévoir :** dossier écrit ≤ 20 p.

---

## Ressources
- Documents officiels (grille/règlement/référentiel) : `certificationdoc/`
- Plan d'issues Bloc 2 : `certificationdoc/bloc2-backlog-plan.md`
- Board : [github.com/users/KanmegneTabouguie/projects/1](https://github.com/users/KanmegneTabouguie/projects/1)
- [Vue d'ensemble](./overview.md) · [JOURNAL](./JOURNAL.md)
