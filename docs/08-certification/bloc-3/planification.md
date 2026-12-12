---
sidebar_position: 1
title: Planification — méthodologie, planning, ressources, RACI
---

# Planification : méthodologie, planning, ressources et RACI

> **Artefact Bloc 3 — issue `#68`.** Couvre **C3.1** (⛔ éliminatoire). Critères de la grille : *la
> méthodologie est justifiée avec ses bénéfices ; l'outil de planification est argumenté et compatible
> avec la méthodologie ; le planning est découpé en phases/tâches/lots (étude → restitution) ; les tâches
> sont assignées selon les compétences (RACI) en tenant compte du handicap ; les points de vigilance sont
> soulignés.*

## 1. Méthodologie de gestion de projet

**Méthode retenue : BMAD (une démarche Agile itérative outillée par l'IA) + livraison trunk-based.** Le
projet a été conduit en **itérations courtes** (sprints), chacune cadrée par un *spec*, découpée en *user
stories*, passée par un **gate de préparation** avant le build, et close par une **rétrospective
d'epic-boundary** (verdict basé sur preuves).

| Critère | Choix | Bénéfice attendu |
|---|---|---|
| Cadre | **Agile / itératif** (BMAD) | livrer une **tranche mince** utile vite, puis itérer ; feedback continu |
| Intégration | **trunk-based** (`main` + PR) | intégration continue, pas de branches longues qui divergent |
| Qualité | **gate de préparation** + **DoD** + rétro | on ne code pas une story « pas prête » ; preuves à la clôture |
| Documentation | **docs-as-code** (Markdown + Git) | la doc évolue avec le code, versionnée, revue en PR |

**Pourquoi pas le cycle en V ?** Le besoin (gouvernance des accès) gagnait à être **découvert par
tranches** (v1 socle → v2 multi-utilisateur → v3 cycle de vie → v4 comptes de service) plutôt que figé en
amont : l'Agile itératif réduit le risque de se tromper longtemps.

## 2. Outil de planification (argumenté + compatible méthodo)

| Outil | Usage | Pourquoi (compatibilité Agile) |
|---|---|---|
| **Découpage Epic → Sprint → Story** | structurer le backlog | granularité Agile native ; chaque story estimée en points |
| **Rétroplanning par sprints** | ordonner les tranches | jalons de fin de sprint = points de validation |
| **GitHub Project (board)** | suivi vivant (voir [pilotage-suivi](./pilotage-suivi.md)) | le board EST le planning opérationnel, compatible itératif |

## 3. Planning détaillé (phases / lots)

Le projet est découpé en **phases d'étude, de conception, de réalisation et de restitution**, matérialisées
par les 4 sprints + le cadrage :

```mermaid
gantt
    title Rétroplanning ktayl-IAM (par sprints)
    dateFormat  YYYY-MM-DD
    axisFormat  %b
    section Étude
    Cadrage (Bloc 1)            :done, c, 2026-09-01, 20d
    section Conception & réalisation
    Sprint v1 - socle (thin slice)      :done, s1, after c, 25d
    Sprint v2 - multi-utilisateur       :done, s2, after s1, 20d
    Sprint v3 - cycle de vie JML        :done, s3, after s2, 25d
    Sprint v4 - comptes de service      :done, s4, after s3, 15d
    section Restitution
    Durcissement + recette + QA  :done, qa, after s4, 10d
    Documentation + certification :active, doc, after qa, 20d
```

| Lot (sprint) | Contenu (lots de stories) | Phase | Jalon de validation |
|---|---|---|---|
| **Cadrage** | parties prenantes → préconisation (Bloc 1) | Étude | validation du cadrage |
| **v1 — socle** | scaffold+SSO, modèle de données, annuaire+manager, **four-eyes**, sync Authentik, who-has-what, audit | Conception + réalisation | v1 en dev (Homer + apps) |
| **v2 — multi-utilisateur** | login réel multi-utilisateur, modèle de rôles | Réalisation | v2 live |
| **v3 — cycle de vie** | birthright, intake RH (JML), joiner, leaver | Réalisation | v3-MVP live prod ([rétro](./comptes-rendus.md)) |
| **v4 — comptes de service** | identités machine gouvernées (four-eyes) | Réalisation | v4 live |
| **Restitution** | durcissement, recette, QA live, doc, certification | Restitution | promotion prod + dépôt |

> **Baseline vs itérations ultérieures.** Les 4 sprints ci-dessus sont le **plan baseline** (socle de
> gouvernance). Conformément à la démarche **Agile itérative** (§1), la roadmap a ensuite été **prolongée**
> par des itérations supplémentaires livrées au-delà du plan initial — **recertification (IGA-03), SCIM
> (IGA-04), SoD (IGA-05), PIM (IGA-07), accès conditionnel (IGA-08), autorisation workload/agent (IGA-09)**
> — soit l'ensemble **IGA-01→09** (cf. [STATUS](../STATUS.md) + [CDCF F5–F16](../bloc-1/cdcf-charge.md)).
> C'est précisément la valeur de l'itératif : découvrir et livrer par tranches plutôt que tout figer en amont.

## 4. Ressources nécessaires

| Type | Ressource |
|---|---|
| **Humaines** | 1 **Expert développeur** (le candidat) couvrant les rôles techniques ; le contexte IS fournit le **commanditaire** + le **RSSI** (voir [management](./management-equipe.md)) |
| **Matérielles** | cluster self-hosted existant (quota ns), Authentik + ERPNext + PostgreSQL en place |
| **Logicielles** | NestJS, Next.js, PostgreSQL, n8n — **open-source** (0 licence) |
| **Financières** | la charge de développement (~96 j/h, voir [budget Bloc 1](../bloc-1/budget.md)) ; 0 infra/licence |

## 5. Matrice RACI (affectation par compétences)

Instanciée depuis le **standard des 15 rôles** de gouvernance de l'IS (R = Responsible · A = Accountable ·
C = Consulted · I = Informed). Sur ce projet **solo**, le candidat **incarne les rôles techniques**
(SA/TL/BE/FE/DBA/DO/QA/SEC/SRE) ; les rôles **STK/PM** sont tenus par le commanditaire (Direction de l'IS)
et le **SEC** est co-assuré avec le RSSI.

| Phase | STK (client) | PM | SA/TL | BE/FE/DBA | DO/SRE | QA | SEC |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| P1 Initiation & cadrage | **A** | R | C | I | I | I | C |
| P2 Architecture & design | C | C | **A/R** | C | C | I | C |
| P3 Développement | I | C | **A** | **R** | C | C | C |
| P4 Infra & CI/CD | I | I | C | C | **A/R** | C | C |
| P5 Tests & sécurité | I | I | C | C | C | **R** | **A** |
| P6 Release & exploitation | **A** | I | C | C | **R** | C | C |

## 6. Prise en compte du handicap

L'affectation et les modalités de travail prennent en compte d'éventuelles **situations de handicap** :
travail **web-first / à distance** (BYOD, pas de contrainte de présence sur site), outils **accessibles**
(l'app elle-même vise le **RGAA**, gate axe en CI — cf. Bloc 2), et **aménagements** possibles (temps,
poste adapté). Les formations préconisées ([plan de compétences](./competences-plan.md)) intègrent ces
modalités.

## 7. Points de vigilance

- **Dépendances amont** (Authentik, ERPNext) : jalons alignés sur leur disponibilité.
- **Projet solo** : risque de bus-factor → compensé par la **documentation-as-code** et les ADR (toute
  décision est tracée et reprenable par un autre agent/développeur).
- **Périmètre v1 mince** : tenir la frontière (ne pas aspirer F5–F13 dans la v1) — arbitrages tracés
  ([arbitrage](./arbitrage.md)).
- **Sécurité** : le produit octroie des accès → le gate sécurité (P5) est bloquant avant toute promotion.

## 8. Couverture de la compétence C3.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Méthodologie justifiée + bénéfices | §1 (BMAD/Agile itératif) |
| Outil de planification argumenté + compatible méthodo | §2 + §3 (epic/sprint/rétroplanning) |
| Planning en phases/tâches/lots (étude → restitution) | §3 (gantt + lots par sprint) |
| Tâches assignées selon compétences (RACI) + handicap | §5 (RACI) + §6 (handicap) |
| Points de vigilance soulignés | §7 |
