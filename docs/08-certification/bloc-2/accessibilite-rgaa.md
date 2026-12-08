---
sidebar_position: 4
title: Accessibilité — référentiel RGAA
---

# Accessibilité : référentiel RGAA & preuves

> **Livrable Bloc 2 — issue `#12`.** Couvre la compétence **C2.2.3** (⛔ éliminatoire, volet accessibilité) :
> *développer en veillant aux exigences d'accessibilité.* Critères de la grille : **« le référentiel
> d'accessibilité est présenté et justifié »** et **« le prototype répond aux exigences du référentiel »**.

## 1. Référentiel choisi : **RGAA** (+ WCAG 2.1 AA)

Le référentiel retenu est le **RGAA** (Référentiel Général d'Amélioration de l'Accessibilité).

**Justification :**
- C'est le **standard français** de référence pour l'accessibilité numérique (obligation légale pour le
  secteur public, cadre reconnu en entreprise).
- Il est **aligné sur WCAG 2.1 niveau AA** (le RGAA opérationnalise les critères WCAG en 106 critères
  testables), donc viser le RGAA = viser WCAG AA.
- Cohérent avec le contexte de l'IS ktayl-solution (gouvernance, auditabilité).

## 2. Dispositif automatisé : un gate **axe** dans la CI

Un **gate d'accessibilité** tourne à chaque push/PR (GitHub Actions `ci.yml`, job frontend) via
**`jest-axe`** — il échoue si une violation structurelle est détectée.

**Résultat réel** (`src/components/__tests__/a11y.test.tsx`) : **6 tests, 0 violation** sur les briques
d'interface custom —

| Composant testé | Vérifie |
|---|---|
| `PersonLabel` (nom · matricule) ×2 | rôles, noms accessibles |
| `StatusStepper` (nominal + leg en échec) ×2 | structure ARIA, état |
| `RequestCard` (lecture seule + override admin) ×2 | rôles, noms accessibles, contrôles |

axe vérifie : **rôles ARIA, noms accessibles, correction ARIA**.

## 3. Preuves dans l'application réelle

Observé sur le prototype en fonctionnement (cf. [captures de la conception](./conception-prototype.md)) :
- **Lien d'évitement** « Skip to content » (`#main-content`) en tête de page → navigation clavier.
- **Landmarks ARIA** sémantiques : `banner`, `navigation`, `main`, `complementary`, `contentinfo`.
- **Noms accessibles** sur les contrôles (ex. *« Account menu for demo.admin »*, *« Select language »*).
- Attribut **`lang`** du document.
- **Contraste** : les tokens de couleur sont **réglés pour AA** (vérifié séparément — axe ne calcule pas
  le contraste en jsdom).

## 4. Honnêteté : automatisé vs audit complet

- Le gate **axe** couvre le **sous-ensemble automatisable** du RGAA (≈ 30–40 % des critères :
  rôles/ARIA/noms/structure). C'est ce qui est **vérifié en continu** et **sans régression**.
- Un **audit RGAA complet** (les 106 critères) comporte une **part manuelle** — navigation 100 % clavier,
  lecteurs d'écran (NVDA/VoiceOver), zoom 200 %, ordre de tabulation. Cette campagne manuelle est le
  **complément** à mener (elle n'invalide pas l'automatisé, elle l'étend).

## 5. Couverture de la compétence C2.2.3 — volet accessibilité (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Le référentiel d'accessibilité est **présenté et justifié** | §1 — RGAA (+ WCAG 2.1 AA) |
| Le prototype **répond aux exigences** du référentiel | §2 (gate axe, 0 violation) + §3 (skip-link, landmarks, noms accessibles, contraste AA) |
