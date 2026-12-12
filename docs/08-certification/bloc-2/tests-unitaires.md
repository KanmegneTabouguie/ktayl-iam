---
sidebar_position: 2
title: Tests unitaires, intégration & couverture
---

# Harnais de tests (unitaires L1 + intégration L2) & couverture

> **Livrable Bloc 2 — issue `#10`.** Couvre la compétence **C2.2.2** (⛔ éliminatoire) :
> *développer un harnais de test unitaire… afin de prévenir les régressions et de s'assurer du bon
> fonctionnement du logiciel.* Critère de la grille : **« les tests unitaires couvrent la majorité du
> code développé »**.

## 1. Outillage

| Élément | Choix |
|---|---|
| Runner | **Vitest** (`npm test` = `vitest run`) |
| Couverture | **`@vitest/coverage-v8`** (`npm run test:cov`) |
| Exécution CI | GitHub Actions `ci.yml` — `npm test` sur backend **et** frontend à chaque push/PR |
| Volumétrie | **29 fichiers de specs · ~185 cas de test** (backend) |

```bash
cd backend && npm run test:cov   # tests unitaires + rapport de couverture
```

## 2. Résultats de couverture (backend)

| Métrique | Couverture |
|---|---|
| **Lignes** | **82,22 %** (1758 / 2138) |
| Statements | 79,65 % (1895 / 2379) |
| Branches | 70,69 % (936 / 1324) |
| Fonctions | 68,28 % (310 / 454) |

→ **354 tests unitaires** ; la majorité du code est couverte → le critère éliminatoire C2.2.2 est satisfait.

**Preuve — le rapport de couverture réel** (vitest / v8) :

![Rapport de couverture du backend (vitest / v8) — 82,22 % de lignes, détail par module](./img/proof-coverage.png)

### Lecture par zone — la logique métier est fortement testée, les adaptateurs d'I/O le sont ailleurs

| Zone | Couv. (lignes) | Nature |
|---|---|---|
| `auth` (guards, OIDC, service-key) | ~92 % | logique métier (sécurité) |
| `config` | ~95 % | logique métier |
| `workplace` | 100 % | logique métier |
| `catalog` (apps/rôles/audit) | ~80 % | logique métier |
| `external-collaborators` (workflow) | ~76–100 % | logique métier |
| `service-accounts` (workflow) | ~78–100 % | logique métier |
| `workflow` (four-eyes) | ~73 % | logique métier |
| `lifecycle` (JML) | ~69–91 % | logique métier |
| `sync/sync.service` (provision/revoke/reconcile) | **~99 %** | logique métier (client Authentik mocké) |
| `scim` / `workload` (IGA-04 / IGA-09) | **94–98 %** | logique métier |
| `directory/authentik.client` | ~2 % | **adaptateur I/O** (HTTP Authentik) |
| `lifecycle/stalwart.client`, `*event.publisher`, `secret-store` | &lt; 10 % | **adaptateurs I/O** (mail, NATS, secrets) |

Le choix est **délibéré et conforme au standard de test maison** : les **adaptateurs d'I/O** (clients
HTTP/NATS/mail, secret-store) ne se testent pas de façon utile en **unitaire** — ils sont
validés par les tests d'**intégration (L2)** et de **contrat (L3)** contre le vrai collaborateur. En
revanche le **moteur de synchronisation** (`sync.service`), qui porte de la **logique** (idempotence,
réconciliation, drift-healing, fail-safe), est désormais testé en unitaire avec le client Authentik mocké
(**~99 %**). Un mock
d'unité sur ces frontières encoderait une hypothèse non vérifiée. La **valeur métier** (décisions,
invariants, workflows) est, elle, couverte à 80–100 %.

## 3. Harnais exemplaire — la double approbation (four-eyes)

La fonctionnalité centrale de ktayl-IAM est la **double approbation** (manager + role owner). Son invariant
de sécurité — *jamais d'auto-approbation, toujours deux personnes distinctes* — est protégé par un jeu de
tests unitaires dédié : **`src/workflow/approver-resolution.spec.ts`** (sur `approver-resolution.ts`).

| Cas de test | Invariant protégé |
|---|---|
| deux approbateurs distincts quand manager, owner et demandeur diffèrent | le chemin nominal du four-eyes |
| le leg **owner** bascule sur le suppléant quand le role owner **est** le demandeur | **pas d'auto-approbation** (AC-4) |
| le leg **manager** bascule sur le suppléant quand le manager résolu **est** le demandeur | **pas d'auto-approbation** |
| le leg owner bascule quand owner == manager | garder **deux personnes distinctes** |
| **revue manuelle** signalée quand owner, manager et suppléant se réduisent à une personne | refuse de garantir faussement le four-eyes |

Ce jeu illustre la discipline : chaque **règle métier** (ici la séparation des tâches) a un test qui
**échoue si la règle est cassée** → prévention des régressions sur l'invariant le plus sensible.

## 4. Tests d'intégration (L2) — modules + **vraie base Postgres**

Au-dessus de l'unitaire, une couche **L2** vérifie que plusieurs modules, services et la **base de
données réelle** fonctionnent ensemble (le « milieu » de la pyramide). Elle utilise **testcontainers** :
chaque suite démarre un **PostgreSQL éphémère**, y exécute les **vraies migrations**, puis exerce les
services contre du **SQL réel** — la classe de bugs que l'unitaire (avec mocks) ne peut pas attraper
(contraintes, FK, `text[]`/`jsonb`, règles de base).

| Suite (`*.int-spec.ts`) | Ce qui est vérifié en base réelle |
|---|---|
| `catalog-audit` | relations **app → rôle → assignment**, `ON DELETE CASCADE`, et l'**audit append-only** au niveau DB (les `UPDATE`/`DELETE` sur `audit_log` sont des no-ops — menace T8) |
| `sod` | `scanViolations()` signale un utilisateur détenant **les deux rôles** d'une paire toxique (jointure réelle `assignment` × `sod_rule`) |
| `recertification` | `openDue()` ouvre **un** item pour un accès arrivé à échéance (routé au role owner), **idempotent** |

```bash
cd backend && npm run test:integration   # démarre un Postgres jetable (testcontainers) + migrations réelles
```

**Discipline du mock (la leçon clé).** Toute frontière mockée en unitaire (client Authentik, etc.) est
**adossée** soit à un test L2 (vraie base), soit — pour les frontières HTTP externes — au **contrat (L3)**
et au **QA gate live (L4)**. Une frontière seulement mockée n'est pas testée. La pyramide complète :

| Couche | Ici | Quand (CI) |
|---|---|---|
| **L0** statique | lint + types + clean-code | chaque push |
| **L1** unitaire | 354 tests, **82 % lignes** (§2) | chaque push |
| **L2** intégration | testcontainers + vrai Postgres (ci-dessus) | job `backend-integration` sur **PR → main** |
| **L3** contrat | OpenAPI + supertest/ajv (§5) | job `backend-integration` sur **PR → main** |
| **L4** E2E / smoke | parcours complet via HTTP réel + vrai Postgres (§6) + le **QA gate live** (SCIM, workload end-to-end) | job `backend-integration` (PR → main) + avant promotion prod |

## 5. Contrat d'API (L3) + documentation **OpenAPI**

L'API expose un **contrat OpenAPI** généré depuis le code (`@nestjs/swagger` + plugin CLI) : **Swagger UI**
sur **`/api/docs`**, le JSON sur **`/api/docs-json`**, et le fichier **commité `backend/api/openapi.json`**
(73 endpoints, 38 schémas). La CI **régénère** la spec et **échoue si elle diverge** du code
(`git diff --exit-code`) → la doc ne peut pas se désynchroniser.

Par-dessus, une couche **L3** vérifie que les **réponses réelles se conforment au contrat** : l'app est
bootée (testcontainers), on tape les endpoints via **supertest**, et chaque corps de réponse est **validé
contre le schéma OpenAPI** (ajv). C'est la classe de bug « la forme change et casse le consommateur » —
attrapée **avant le merge**.

| Cas (plan agent / M2M, `*.contract-spec.ts`) | Contrat vérifié |
|---|---|
| `GET /api/health` | `200` |
| `POST /api/oauth/token` mauvais `grant_type` | `400` (contrat de requête, ValidationPipe) |
| `POST /api/oauth/token` creds invalides | `401` |
| `POST /api/oauth/token` valide | `200` **conforme à `TokenResponseDto`** |
| `GET /api/workload/contracts` token in-scope | `200` **conforme à `WorkloadContractsResponseDto`** |
| `GET /api/workload/contracts` sans token / hors-scope | `401` / `403` |

```bash
cd backend && npm run openapi:gen    # régénère api/openapi.json depuis le code
cd backend && npm run test:contract  # valide les réponses live contre la spec (ajv)
```

> **Postman / Newman ?** Ils taperaient exactement cette couche **L3/L4** (l'API en marche). La spec
> `openapi.json` ci-dessus est **importable** dans Postman — mais le contrat est déjà **vérifié
> automatiquement en CI**, sans étape manuelle.

## 6. E2E / smoke (L4) — le parcours complet sur infra réelle

Au sommet, un test **E2E** rejoue le **parcours cœur du produit** de bout en bout, via le **vrai HTTP** et
un **vrai Postgres** (testcontainers) : cataloguer une application + un rôle → **déposer une demande** →
**approuver les DEUX legs** du four-eyes (par **deux approbateurs distincts**) → vérifier que l'accès
apparaît dans le **who-has-what**. Le contrôle four-eyes n'est **pas contourné** : un 2ᵉ test prouve que
l'**auto-approbation est refusée**.

| Scénario (`*.e2e-spec.ts`) | Vérifié |
|---|---|
| request → double approbation → octroi | une approbation seule laisse la demande `pending` ; les **deux** → `approved` + l'accès est visible en who-has-what |
| contrôle réel | approuver en tant que demandeur → **refusé** (pas d'auto-approbation) |

```bash
cd backend && npm run test:e2e   # parcours complet, app bootée en testcontainer
```

> Les guards réels tournent (l'identité est injectée via un en-tête de test) — la règle métier four-eyes
> est donc exercée pour de vrai, pas simulée. Le **QA gate live** (SCIM, workload end-to-end) reste le L4
> complémentaire contre le dev déployé avant promotion prod.

## 7. Couverture de la compétence C2.2.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Les tests unitaires couvrent la **majorité** du code développé | §2 — lignes 82,22 % / statements 79,65 % (354 tests) ; logique métier 90–100 % |
| Harnais couvrant une fonctionnalité demandée | §3 — le four-eyes (`approver-resolution.spec.ts`) |
| **Tests d'intégration** (modules + vraie base) | §4 — 3 suites L2 (testcontainers + Postgres réel) en CI |
| **Contrat d'API** (OpenAPI + conformité des réponses) | §5 — spec `openapi.json` + 7 tests L3 (supertest/ajv) en CI |
| **E2E / parcours complet** | §6 — le four-eyes de bout en bout (L4) sur infra réelle en CI |
| Prévention des régressions | §3 — un test par règle métier ; L0–L4 exécutés en CI à chaque push/PR |
