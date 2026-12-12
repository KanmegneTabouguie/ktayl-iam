---
sidebar_position: 5
title: Cahier de recettes
---

# Cahier de recettes

> **Livrable Bloc 2 — issue `#14`.** Couvre la compétence **C2.3.1** (⛔ éliminatoire) :
> *élaborer le cahier de recettes… afin de détecter les anomalies et les régressions.* Critères de la
> grille : **« le cahier reprend l'ensemble des fonctionnalités attendues »** et **« les tests
> fonctionnels, structurels et de sécurité exécutés sont conformes au plan défini »**.

## Plan de recette

Trois familles de scénarios couvrant les fonctionnalités de ktayl-IAM. Colonne **« Vérifié par »** :
`auto` = test automatisé (vitest, rejoué en CI à chaque push) · `live` = vérifié sur le prototype en
fonctionnement (login SSO Authentik réel) · les deux quand c'est le cas.

## 1. Tests fonctionnels

| ID | Scénario | Résultat attendu | Vérifié par |
|---|---|---|---|
| F1 | Un utilisateur non connecté ouvre la console | Redirection vers Authentik ; après login, retour authentifié sur `/me` | **live** + `oidc.strategy.spec` |
| F2 | Un collaborateur demande le rôle R dans l'app A | Demande créée, statut `pending`, **2 legs** (manager + role owner) | auto (`workflow.service.spec`) |
| F3 | Le manager **et** le role owner approuvent | Assignment écrit → **provisionné** dans le groupe Authentik → accès au prochain login | auto (workflow + sync) |
| F4 | L'un des deux approbateurs refuse | **Rien n'est provisionné**, la demande est rejetée | auto (`workflow.service.spec`) |
| F5 | L'IT dépose une demande **au nom d'**un employé | Demande créée pour la cible, four-eyes de la **cible**, auteur (admin) tracé | auto (`requests.controller`) |
| F6 | L'IT onboarde un collaborateur externe (sponsor + Security approuvent) | Compte Authentik + **groupes scopés** + invitation ; statut `active` + `expiresAt` | auto (external-collaborator specs) |
| F7 | Un événement **Leaver** (JML) est reçu | Compte **désactivé** + sessions révoquées | auto (`lifecycle.service.spec`) |
| F8 | L'admin consulte le catalogue applications/rôles | Les apps + rôles (seedés) s'affichent avec leurs groupes Authentik | **live** + auto (`api-functional.e2e`) |
| F9 | L'auditeur consulte le journal d'audit | Les actions listées, **paginées** (`{data,total,links}`), filtrables, exportables (CSV/JSON) | **live** + auto (`journey.e2e` pagination) |
| F10 | **Parcours bout-en-bout** (HTTP) : cataloguer → demander → **approuver les 2 legs** → who-has-what | L'accès apparaît ; l'auto-approbation est **refusée** | auto (`journey.e2e`) |
| F11 | **CRUD catalog via l'API** : créer app + rôle, puis GET collections | Le créé apparaît dans `/applications`, `/applications/:id`, `/applications/:id/roles` | auto (`api-functional.e2e`) |
| F12 | **Créer une règle SoD via l'API** | La paire toxique apparaît dans `GET /sod/rules` | auto (`api-functional.e2e`) |

## 2. Tests structurels

| ID | Scénario | Résultat attendu | Vérifié par |
|---|---|---|---|
| S1 | POST avec un champ inconnu ou malformé | **422** — requête rejetée (`ValidationPipe` + `forbidNonWhitelisted`) | auto (DTO/validation) |
| S2 | Le même grant est appliqué deux fois | **Une seule** appartenance (idempotence, pas de doublon) | auto (sync / `reconcile-diff.spec`) |
| S3 | Tentative de modifier/supprimer une ligne d'audit | **Impossible** — table `audit_log` append-only | auto (migration `AuditAppendOnly`) |
| S4 | Redémarrage du backend | Les sessions sont **conservées** (store Postgres, pas en mémoire) | code (`main.ts` PgSession) |

## 3. Tests de sécurité

| ID | Scénario | Résultat attendu | Vérifié par |
|---|---|---|---|
| Sec1 | Un collaborateur appelle une route `@AdminOnly` | **403 Forbidden** | auto (`admin.guard.spec`) |
| Sec2 | Le demandeur est aussi l'approbateur | Le leg est **réassigné au suppléant** (four-eyes préservé, pas d'auto-approbation) | auto (`approver-resolution.spec`) |
| Sec3 | Accès à une application sans le groupe entitlé | **403** (binding Authentik Application↔groupe, ADR-003 / deny-by-default) | **live** + enforcement |
| Sec4 | Provision d'un collaborateur externe | **Uniquement** les `groupRefs` scopés — jamais de birthright-plus | auto (`external-collaborator-provisioning.spec`) |
| Sec5 | Provision générant un secret (lien d'invitation) | Le secret **n'apparaît pas** dans l'audit | auto (provisioning spec — « invite link never audited ») |

## Conformité au plan

- **Fonctionnels, structurels et de sécurité** sont couverts (les 3 familles exigées).
- **Functional testing au niveau HTTP (API).** Au-delà des specs de service, les scénarios F8–F12 sont
  rejoués **via de vraies requêtes HTTP** (supertest, app bootée sur un Postgres testcontainer) : paires
  requête/réponse, **codes d'erreur** (400 corps invalide · 400 id malformé · 404 id inconnu · 401/403) et
  **exactitude des données** (la ressource créée réapparaît dans les GET). C'est la couche **L3 contrat +
  L4 e2e** (cf. [Tests](./tests-unitaires.md) §4–§6).
- Les scénarios `auto` sont **rejoués en CI** à chaque push/PR → **détection des régressions**.
- Les scénarios `live` ont été **vérifiés sur le prototype déployé** (login SSO réel, cf.
  [conception & captures](./conception-prototype.md)).
- Lien avec les autres livrables : la couverture du code est détaillée dans
  [Tests & couverture](./tests-unitaires.md) ; les contrôles de sécurité dans
  [OWASP Top 10](./owasp-top10.md).

## Couverture de la compétence C2.3.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Le cahier reprend l'ensemble des fonctionnalités attendues | §1 (F1–F9) — demande, double approbation, provisioning, externes, JML, catalogue, audit |
| Tests **fonctionnels, structurels et de sécurité** conformes au plan | §1 + §2 + §3 — les 3 familles, avec résultat attendu + moyen de vérification |
