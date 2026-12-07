# Bloc 2 — Concevoir & développer : plan d'issues (BROUILLON pour revue)

> **Statut : à relire avant création GitHub.** Rien n'est encore poussé. Après validation, les issues
> seront créées sur `KanmegneTabouguie/ktayl-iam` **au rythme humain** (pas de rafale `gh` — règle
> anti-suspension) puis ajoutées au board du GitHub Project.

## Rappel de l'épreuve (règlement + grille)
- **Bloc 2 = ÉCRIT** : un **dossier de 30 pages max** + **le code source**. Jury = 2 pros externes.
- **Validé si** ≥ 50 % des 9 compétences acquises **ET** aucune **éliminatoire** non-acquise.
- **Éliminatoires : C2.2.1 · C2.2.2 · C2.2.3 · C2.3.1** → priorité absolue (P1).

## Réalité technique actuelle (à décrire telle quelle, pas d'invention)
- **CI (intégration continue)** = GitHub Actions `ci.yml` : lint + build + test (vitest) sur backend **et**
  frontend, gate **axe a11y / RGAA** déjà présent. Standalone, aucun step deploy.
- **Build image / déploiement** = GitLab CI `.gitlab-ci.yml` : build souverain de l'image backend →
  registre GitLab → miroir crane → **registre Gitea** → l'overlay **dev** pull depuis Gitea. **Pas de GAP
  ni Kargo.**
- Tests : **vitest** + `@vitest/coverage-v8` (`npm run test:cov`), config **e2e** (`test:e2e`). Frontend : **jest-axe**.
- **Manque** : CHANGELOG / release-please (versioning), les 3 manuels, le cahier de recettes, le mapping OWASP, le rapport RGAA formel.

## Les issues proposées (1 epic + 10 stories)

| ID | Titre | Compétences | Élim. | Prio | Livrable (→ `docs/`) |
|---|---|---|:--:|:--:|---|
| **CERT-B2** | *(Epic)* Bloc 2 — dossier de certification (30 p) + code | toutes C2.x | — | P1 | le dossier assemblé |
| CERT-B2-01 | Protocole CI/CD : intégration + déploiement continu + critères qualité/perf | C2.1.1, C2.1.2 | — | P2 | `ci-cd-protocol.md` |
| CERT-B2-02 | Conception : architecture maintenable + prototype + framework/paradigmes | C2.2.1 | ✅ | **P1** | `conception-prototype.md` |
| CERT-B2-03 | Harnais de tests unitaires + mesure de couverture | C2.2.2 | ✅ | **P1** | rapport couverture + `tests-unitaires.md` |
| CERT-B2-04 | Sécurité : mapping explicite OWASP Top 10 + mesures | C2.2.3 | ✅ | **P1** | `owasp-top10.md` |
| CERT-B2-05 | Accessibilité : référentiel RGAA + audit axe + corrections + rapport | C2.2.3 | ✅ | **P1** | `accessibilite-rgaa.md` |
| CERT-B2-06 | Versioning : historique des versions (release-please + CHANGELOG) | C2.2.4 | — | P2 | `CHANGELOG.md` + workflow |
| CERT-B2-07 | Cahier de recettes (scénarios fonctionnels/structurels/sécurité + résultats) | C2.3.1 | ✅ | **P1** | `cahier-de-recettes.md` |
| CERT-B2-08 | Plan de correction des bogues (process + exemples qualifiés) | C2.3.2 | — | P2 | `plan-correction-bogues.md` |
| CERT-B2-09 | Manuels : déploiement + utilisation + mise à jour | C2.4.1 | — | P2 | `manuels/{deploiement,utilisation,mise-a-jour}.md` |
| CERT-B2-10 | Assemblage du dossier Bloc 2 (≤ 30 p) + vérif des 4 éliminatoires | — | — | **P1** | le dossier final (docx/pdf) |

---

## Détail par issue (corps + critères d'acquisition, repris de la grille)

### CERT-B2-01 — Protocole CI/CD (C2.1.1, C2.1.2)
- **À faire** : documenter le pipeline réel — CI GitHub (lint+build+test+a11y), build souverain GitLab →
  Gitea → overlay dev ; décrire les **séquences** d'intégration et de déploiement ; lister les **critères
  de qualité/perf** (eslint clean-code floor, build, couverture vitest, gate axe). Ajouter un diagramme.
- **Acquis si** : le protocole d'intégration + de déploiement est explicité, les séquences sont définies,
  l'environnement de dev est détaillé, les critères qualité/perf répondent aux exigences.

### CERT-B2-02 — Conception : archi maintenable + prototype + framework **(ÉLIM C2.2.1)**
- **À faire** : page de conception = architecture logicielle maintenable (monolithe modulaire NestJS),
  présentation du prototype fonctionnel (l'app live), justification du framework + paradigmes, prise en
  compte ergonomie + sécurité. Réutilise `solution-architecture.md` + `business-exchanges.md`.
- **Acquis si** : bonnes pratiques (framework/paradigmes) respectées, prototype fonctionnel couvrant les
  fonctionnalités principales + user stories, composants d'interface présents, exigences de sécurité satisfaites.

### CERT-B2-03 — Tests unitaires + couverture **(ÉLIM C2.2.2)**
- **À faire** : lancer `npm run test:cov`, viser la couverture de la **majorité** du code métier,
  documenter le harnais sur ≥ 1 fonctionnalité (ex. le workflow dual-approval). Combler si < seuil.
- **Acquis si** : les tests unitaires couvrent la majorité du code développé.

### CERT-B2-04 — Sécurité OWASP Top 10 **(ÉLIM C2.2.3)**
- **À faire** : mapping explicite des **10 failles OWASP** → mesures en place dans ktayl-iam (authz
  RequireCapability, deny-by-default, audit append-only, secrets ESO/Vault, input validation, etc.).
  Réutilise `threat-model.md` + la revue d'API sécurisée.
- **Acquis si** : les mesures couvrent les 10 failles principales décrites par l'OWASP.

### CERT-B2-05 — Accessibilité RGAA **(ÉLIM C2.2.3)**
- **À faire** : le gate **axe** existe déjà en CI → choisir + justifier le référentiel (**RGAA**), lancer
  l'audit, corriger, produire le rapport d'accessibilité.
- **Acquis si** : le référentiel d'accessibilité est présenté et justifié ; le prototype répond à ses exigences.

### CERT-B2-06 — Versioning / historique des versions (C2.2.4)
- **À faire** : mettre en place **release-please** (ou documenter la stratégie de versioning
  git SHA + Gitea) + **CHANGELOG** ; tracer les évolutions. *(Gap confirmé : pas de CHANGELOG aujourd'hui.)*
- **Acquis si** : un système de gestion de versions est utilisé, les évolutions sont tracées, le logiciel
  est manipulable en autonomie.

### CERT-B2-07 — Cahier de recettes **(ÉLIM C2.3.1)**
- **À faire** : rédiger le cahier de recettes (scénarios **fonctionnels, structurels, de sécurité** +
  résultats attendus) couvrant les fonctionnalités, relié aux tests e2e (`test:e2e`) + QA gate.
- **Acquis si** : le cahier reprend l'ensemble des fonctionnalités ; les tests exécutés sont conformes au plan.

### CERT-B2-08 — Plan de correction des bogues (C2.3.2)
- **À faire** : process d'analyse des anomalies/régressions + exemples réels qualifiés + corrections
  (puise dans l'historique git + le QA gate).
- **Acquis si** : bogues détectés/qualifiés/traités ; analyse des points d'amélioration ; corrections conformes.

### CERT-B2-09 — Manuels (C2.4.1)
- **À faire** : 3 manuels — **déploiement**, **utilisation**, **mise à jour** — clairs, décrivant les choix
  techno/langages. *(Gap.)*
- **Acquis si** : manuels rédigés avec clarté ; la doc décrit les choix techniques.

### CERT-B2-10 — Assemblage du dossier (≤ 30 p) + check éliminatoires
- **À faire** : compiler B2-01→09 en un dossier conforme ≤ 30 pages + **vérifier chaque éliminatoire**
  (C2.2.1, C2.2.2, C2.2.3, C2.3.1) comme couvert avant dépôt.
- **Acquis si** : dossier conforme au format, les 4 éliminatoires sont démontrés.

---

## Étapes
1. **Revue** de ce plan (ajuster titres/scope/priorités).
2. **Création GitHub** (après validation) — au rythme humain, sur `KanmegneTabouguie/ktayl-iam`.
3. **Ajout au board** du GitHub Project (à confirmer : quel board ? board perso ou andrelair-platform #17).
4. **Production** des livrables, dans `docs/` (réutilisables + sur le site Docusaurus), puis assemblage (B2-10).
