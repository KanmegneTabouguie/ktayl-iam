---
sidebar_position: 1
title: Mise à jour des dépendances
---

# Processus de mise à jour des dépendances tierces

> **Livrable Bloc 4 — issue `#27`.** Couvre **C4.1.1**. Critère de la grille : *le processus de mise à
> jour précise la fréquence, le périmètre concerné et le type de mise à jour (automatique ou manuel).*

## 1. Périmètre des dépendances

ktayl-IAM dépend de trois écosystèmes de composants tiers, tous suivis automatiquement :

| Écosystème | Périmètre | Volume |
|---|---|---|
| **npm — backend** | API NestJS (runtime + outils de dev) | 20 dépendances + 21 de développement |
| **npm — frontend** | UI Next.js (runtime + outils de dev) | 11 dépendances + 20 de développement |
| **GitHub Actions** | actions du pipeline CI (`checkout`, `setup-node`...) | versions épinglées |

## 2. Outil et fréquence

La mise à jour est **outillée par Dependabot** (fichier `.github/dependabot.yml`, versionné dans le
dépôt). Le processus est le suivant :

| Paramètre | Valeur |
|---|---|
| **Fréquence** | **hebdomadaire** (chaque lundi), par écosystème |
| **Type** | **semi-automatique** : Dependabot ouvre la *pull request*, la fusion reste **manuelle** (revue humaine) |
| **Groupage** | les mises à jour **mineures et correctives** sont groupées en une seule PR par écosystème (moins de bruit) ; les **majeures** restent isolées (revue individuelle) |
| **Plafond** | 5 PR ouvertes maximum par écosystème (évite l'engorgement) |
| **Convention de commit** | `chore(deps)` / `chore(ci)` — alimente le [journal des versions](./journal-versions.md) |

## 3. Séquence d'une mise à jour

```mermaid
flowchart LR
    DB["Dependabot\nscan hebdomadaire"]
    PR["Pull request\n(groupée, label dependencies)"]
    CI["CI ci.yml\nlint + build + test"]
    REV["Revue humaine\n(impact + changelog amont)"]
    MERGE["Fusion sur main\n→ release-please"]
    DB --> PR --> CI
    CI -->|vert| REV --> MERGE
    CI -->|rouge| PR
```

1. **Détection** — Dependabot compare les versions installées aux dernières versions publiées.
2. **Proposition** — une PR est ouverte (notes de version du composant incluses).
3. **Validation automatique** — la **CI** (`ci.yml`) rejoue **lint + build + test** sur la PR : une mise
   à jour qui casse la compilation ou les tests est bloquée **avant** toute fusion.
4. **Revue humaine** — l'ampleur du changement (mineur/majeur) et les notes de version amont sont
   évaluées ; une mise à jour **majeure** fait l'objet d'une revue dédiée.
5. **Intégration sécurisée** — la fusion sur `main` relance la CI complète ; `release-please` consigne
   le changement dans le [journal des versions](./journal-versions.md).

## 4. Articulation avec la sécurité

Ce processus est le premier rempart de la chaîne d'approvisionnement logicielle : une **faille connue**
dans une dépendance (CVE) est corrigée en adoptant rapidement la version corrigée, sans attendre une
intervention manuelle. Il complète les mesures applicatives décrites dans le
[mapping OWASP du Bloc 2](../bloc-2/owasp-top10.md) (A06 : *Vulnerable and Outdated Components*).

## 5. Couverture du critère C4.1.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Fréquence des mises à jour précisée | §2 — hebdomadaire (chaque lundi) |
| Périmètre concerné précisé | §1 — backend npm, frontend npm, GitHub Actions |
| Type (automatique / manuel) précisé | §2 — semi-automatique (PR auto, fusion manuelle après CI + revue) |
