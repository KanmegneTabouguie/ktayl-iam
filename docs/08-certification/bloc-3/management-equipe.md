---
sidebar_position: 4
title: Management d'équipe
---

# Management d'équipe : affectation, styles, outils collaboratifs

> **Artefact Bloc 3 — issue `#71`.** Couvre **C3.3.1** (piloter l'équipe *en prenant en compte les
> personnes en situation de handicap, en intégrant les spécificités d'un contexte multiculturel,
> international*). Critères de la grille : *les principes et techniques de management sont présentés et
> adaptés (empathie, écoute, leadership) ; les **spécificités des personnes en situation de handicap** sont
> prises en compte ; la **charge de travail est répartie de manière équilibrée** ; une analyse critique
> d'une situation ou posture managériale est présentée avec des recommandations réalistes ; les outils
> collaboratifs intègrent le partage de ressources ; les choix d'outils sont pertinents.*

## 1. Le contexte d'équipe (cadrage honnête)

Le projet a été mené **en solo** par le candidat (Expert développeur). Le management est donc présenté sous
deux angles complémentaires : **(a)** la coordination des **15 rôles de gouvernance** de l'IS que le
candidat **incarne** (modèle d'équipe cible, matrice RACI de la [planification](./planification.md)), et
**(b)** la relation avec les **parties prenantes réelles** (commanditaire, RSSI) — voir
[parties prenantes Bloc 1](../bloc-1/parties-prenantes.md).

## 2. Affectation des missions (par rôle / compétence)

Les missions sont affectées **selon la compétence requise**, via la matrice RACI :

| Mission | Rôle responsable (R) | Rôle redevable (A) |
|---|---|---|
| Architecture + ADR | SA / TL | SA |
| Développement API + UI | BE / FE | TL |
| Modèle de données + migrations | DBA | TL |
| CI/CD + déploiement | DO / SRE | DO |
| Tests + recette | QA | QA |
| Durcissement + revue sécurité | SEC | SEC + RSSI |
| Validation métier | — | Commanditaire (STK) |

## 3. Styles managériaux mobilisés

Les quatre styles (directif / persuasif / participatif / délégatif) sont mobilisés **selon la situation** :

| Style | Quand | Exemple sur le projet |
|---|---|---|
| **Directif** | sujet critique, non négociable | le four-eyes et le moindre privilège : non discutables (exigence RSSI) |
| **Persuasif** | choix structurant à faire adhérer | convaincre du **build vs achat** (ADR-006) par l'argumentaire |
| **Participatif** | conception ouverte | les **arbitrages** d'architecture discutés/tracés en ADR |
| **Délégatif** | tâches cadrées | l'automatisation (CI, Dependabot, n8n) déléguée à l'outillage |

## 4. Analyse critique d'une posture managériale

**Situation.** Au sprint v3, face à l'intake RH, la tentation était de **suivre la recommandation du plan**
(webhook) par confort. Le candidat a **challengé sa propre décision** et retenu l'alternative NATS (cf.
[arbitrage](./arbitrage.md)).

**Analyse critique.** La posture « exécuter le plan sans le questionner » aurait livré une solution
**fragile**. La posture adoptée — **remettre en cause avec preuves** (tests, contrat HMAC) — est plus
exigeante mais plus sûre. **Risque de cette posture :** sur-ingénierie / retard si on rediscute tout.
**Recommandations réalistes :** limiter la remise en cause aux **décisions structurantes** (celles qui
méritent un ADR), et **time-boxer** l'arbitrage pour ne pas bloquer le sprint.

## 5. Outils collaboratifs (partage de ressources)

| Outil | Objectif | Partage de ressources |
|---|---|---|
| **GitHub** (issues, PR, Project) | backlog + revue de code + suivi | code, décisions, historique **partagés et versionnés** |
| **ADR (docs-as-code)** | tracer les décisions | tout nouveau venu reprend le **pourquoi** |
| **Documentation Docusaurus** | base de connaissance | artefacts accessibles à tous |
| **Matrix / Element** (IS) | communication d'équipe | canaux de projet |
| **Système de continuité** (STATUS + JOURNAL) | reprise cross-agent | **n'importe quel agent/dev** reprend le contexte |

**Pertinence :** ces outils sont choisis pour qu'une décision ou une ressource ne vive **jamais dans une
seule tête** — essentiel sur un projet solo (anti bus-factor).

## 6. Management inclusif & contexte multiculturel / international

> Projet mené en solo : la posture ci-dessous décrit **comment l'équipe cible serait managée** — elle est
> cohérente avec le reste du dispositif (remote-first / BYOD de la [planification](./planification.md) §6,
> modalités de formation adaptées de [compétences-plan](./competences-plan.md) §4).

### Personnes en situation de handicap (intégration + poste adapté)
- **Pas de contrainte de site** : travail **web-first / à distance** (BYOD) → l'accès au poste n'est jamais
  un obstacle physique ; **aménagements** possibles (temps, matériel, poste adapté).
- **Outils accessibles** : la plateforme elle-même vise le **RGAA** (gate axe en CI, Bloc 2) et la
  documentation est **accessible** (contraste, sous-titres sur les replays vidéo).
- **Intégration** : onboarding par **binôme (buddy)** + **docs écrites asynchrones** → la personne monte en
  autonomie sans dépendre d'un créneau synchrone.

### Contexte multiculturel / international (équipe distribuée)
- **Asynchrone-first & écrit** : décisions tracées en **ADR**, backlog + revues sur **GitHub**, base de
  connaissance Docusaurus → une équipe sur **plusieurs fuseaux** n'est jamais bloquée par un créneau commun.
- **Langue pivot** : code, commits et documentation en **anglais** (bilingue EN/FR) → lingua franca neutre,
  pas de barrière linguistique à la contribution.
- **Respect des contextes** : pas de réunion imposée hors des heures locales ; les **rituels** (CR, points
  de validation) sont documentés et rejouables, sans prérequis de culture partagée.

### Répartition équilibrée de la charge
La matrice **RACI** (§2 + [planification](./planification.md)) répartit les responsabilités **par rôle/
compétence** : aucun rôle n'est surchargé, chaque mission a **un R et un A** distincts — la charge est
lissée sur l'ensemble de l'équipe cible, pas concentrée sur une personne.

## 7. Couverture de la compétence C3.3.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Principes/techniques de management présentés et adaptés | §3 (4 styles situés) + §1 (empathie/écoute des PP) |
| **Spécificités des personnes en situation de handicap prises en compte** (intégration, poste adapté) | §6 (management inclusif) |
| **Contexte multiculturel / international intégré** | §6 (équipe distribuée, asynchrone-first, langue pivot) |
| **Charge de travail répartie de manière équilibrée** | §2 (RACI) + §6 |
| Analyse critique d'une posture + recommandations réalistes | §4 |
| Outils collaboratifs intégrant le partage de ressources ; choix pertinents | §5 |
