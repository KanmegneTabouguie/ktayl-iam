---
sidebar_position: 1
title: Conception — architecture, prototype & framework
---

# Conception : architecture maintenable, prototype & framework

> **Livrable Bloc 2 — issue `#9 [CERT-B2-02]`.** Couvre la compétence **C2.2.1** (⛔ éliminatoire) :
> *concevoir un prototype de l'application logicielle en tenant compte de l'ergonomie et des équipements
> ciblés, afin de répondre aux fonctionnalités attendues et aux exigences de sécurité.*
> Assemble [Solution Architecture](../../02-architecture/solution-architecture.md) +
> [Échanges métier](../../02-architecture/business-exchanges.md) + [ADR-006](../../02-architecture/adr/000-index.md).

## 1. Architecture logicielle maintenable — monolithe modulaire

ktayl-IAM est un **monolithe modulaire** : **une** API NestJS + **une** base PostgreSQL, découpée en
**modules par domaine** (frontières logiques claires, pas d'imports croisés anarchiques). C'est le choix
d'[ADR-006](../../02-architecture/adr/000-index.md) (construire sur mesure plutôt qu'adopter MidPoint).

**Formalisme retenu : le modèle C4, vue « conteneurs »** — standard de facto de la description
d'architecture logicielle. Le diagramme ci-dessous en respecte les règles : une **frontière de système**,
des **conteneurs** (UI, API, base), les **systèmes externes** distingués, des **relations toutes
labellisées** (technologie + but), et une **légende** explicitant formes, couleurs et flèches.

![Architecture de ktayl-IAM — diagramme de conteneurs (modèle C4), légende incluse](./img/diagram-conception-prototype.png)

**Pourquoi c'est maintenable :**
- **Séparation des responsabilités** par module (un domaine = un module) → on fait évoluer un domaine sans
  toucher aux autres.
- **Une seule frontière d'écriture** vers Authentik : seul le module `sync` écrit les groupes/appartenances.
- **Injection de dépendances** (NestJS) → modules testables en isolation, mocks aux frontières.
- **Déploiement simple** (un build, une image, une base) — *couplage à surveiller* (frontières à tenir).

### Patterns d'architecture mobilisés

L'architecture combine plusieurs **patterns reconnus**, tous présents dans le code :

| Pattern | Où dans le code | Bénéfice |
|---|---|---|
| **Monolithe modulaire** | modules par domaine (catalog, workflow, lifecycle…), un déployable, une base | simplicité de déploiement + frontières claires |
| **Architecture en couches** (par module) | Controller → Service → Repository/Entity | séparation des responsabilités, testabilité |
| **Ports & adaptateurs** (adapter / anti-corruption) | `authentik.client.ts`, `hr.client.ts`, `stalwart.client.ts` | isole les systèmes externes derrière des clients dédiés |
| **Injection de dépendances / IoC** | NestJS `@Injectable` / `@Module` (28 services) | couplage faible, mocks aux frontières |
| **Repository** | TypeORM `Repository<Entity>` | accès aux données découplé du métier |
| **Guards** (préoccupation transverse) | `authenticated`, `admin`, `service-key`, `oidc-auth` | authentification/autorisation centralisée (aspect) |
| **Seam événementiel** | `nats.consumer` (JML) + `event.publisher` (webhook) | découplage SIRH ↔ IAM |

## 2. Présentation du prototype fonctionnel

Le prototype est **fonctionnel et manipulable en autonomie**, déployé en dev et prod. L'UI Next.js
(App Router) est organisée en **deux espaces**, alignés sur le modèle d'autorisation
([operation-authorization-model](../../03-access-model/operation-authorization-model.md)) :

### Espace employé — `/me` (self-service, tout collaborateur)
| Route | Fonction |
|---|---|
| `/me` | accueil self-service |
| `/me/access` | **mes accès** (grants gouvernés + groupes Authentik live, fusionnés) |
| `/me/request` | **demander** un rôle (catalogue d'applications/rôles) |
| `/me/requests` | suivi de **mes demandes** (état par leg) |
| `/me/approvals` | **approuver** les legs qui me sont assignés (manager / role owner) |

### Espace admin — `/admin` (IT/Admin gouvernance, capability-gated)
| Route | Fonction |
|---|---|
| `/admin` | tableau de bord gouvernance |
| `/admin/requests` | file des demandes (vue complète, réassignation) |
| `/admin/external-collaborators` | onboarding de **collaborateurs externes** (sponsor + Security, expiry) |
| `/admin/service-accounts` | **comptes de service** (identités machine, four-eyes) |
| `/admin/audit` | **journal d'audit** (who-has-what, append-only) + export |

### Captures du prototype (prototype réellement exécuté, login SSO Authentik réel)

> Captures prises sur le prototype **en fonctionnement** (backend NestJS + frontend Next.js + PostgreSQL +
> Authentik), après un **login OIDC réel** (utilisateur `demo.admin`, groupe `ktayl-admin`).

**Espace employé — tableau de bord (`/me`)** : self-service, cartes de suivi, file d'approbations.

![Tableau de bord employé](./img/ui-01-me-dashboard.png)

**Demande d'accès (`/me/request`)** : application → rôle, avec le rappel du **four-eyes** (manager + role owner).

![Demande d'accès self-service](./img/ui-03-me-request.png)

**Catalogue applications & rôles (`/admin`)** : le référentiel gouverné (chaque rôle ↔ un groupe Authentik).

![Catalogue applications et rôles](./img/ui-02-admin-catalog.png)

**Collaborateurs externes (`/admin/external-collaborators`)** : onboarding gouverné (sponsor + Security, expiry dur, sweep anti-orphelin).

![Console collaborateurs externes](./img/ui-04-admin-external-collaborators.png)

**Journal d'audit (`/admin/audit`)** : piste append-only, filtrable, exportable (CSV / JSON).

![Journal d'audit append-only](./img/ui-05-admin-audit.png)

**Composants d'interface** présents et fonctionnels : `app-shell` (navigation + session SSO),
`status-stepper` (cycle de vie des demandes/collaborateurs), `person-label`, et la bibliothèque `ui/`.

**Couverture des fonctionnalités principales + user stories** (epics IGA) : demande + **double
approbation** (IGA-01), modèle rôles/entitlements (IGA-02), provisioning Authentik (sync), cycle de vie
JML (lifecycle), collaborateurs externes (ADR-009), comptes de service (IGA-06), audit (IGA-05). Les
parcours correspondent aux [5 échanges métier](../../02-architecture/business-exchanges.md).

## 3. Framework & paradigmes de développement

| Choix | Rôle | Justification |
|---|---|---|
| **TypeScript** (bout en bout) | langage unique API + UI | un seul langage, typage fort, moins de bugs d'intégration |
| **NestJS** (API) | modules · DI · décorateurs · guards | structure le monolithe modulaire + l'authz (`@RequireCapability`) ; fit CRUD + workflow + intégration |
| **Next.js (App Router)** | UI admin | rendu serveur, routage par dossier, composants réutilisables |
| **TypeORM + PostgreSQL** | persistance | migrations versionnées, entités = source de vérité |
| **Paradigmes** | modular-monolith, DI, four-eyes, idempotence (sync réconciliateur) | maintenabilité + testabilité |

## 4. Ergonomie & équipements ciblés

- **Web-first / BYOD** : l'application est une **web-app responsive** derrière le SSO Authentik —
  cohérent avec la stratégie *browser-first* (pas d'endpoint managé). Cible = navigateur desktop.
- **Ergonomie** : deux espaces distincts (employé vs admin), un *stepper* qui rend lisible l'état d'une
  demande à chaque leg, des libellés de personnes homogènes.
- **Accessibilité** : gate **axe/RGAA** intégré à la CI (voir le livrable B2-05).

## 5. Exigences de sécurité satisfaites

- **Authentification** déléguée à Authentik (OIDC) — jamais réimplémentée.
- **Autorisation** : guards `@RequireCapability` / `@AdminOnly`, **deny-by-default**, séparation des
  tâches (pas d'auto-approbation dans le four-eyes).
- **Secrets** hors Git (ESO/Vault — token Authentik à moindre privilège).
- **Audit append-only** de chaque action.
- Détail des contre-mesures : [Threat model](../../02-architecture/threat-model.md) + le mapping
  **OWASP Top 10** (livrable B2-04).

## 6. Couverture de la compétence C2.2.1 (grille)

| Critère d'acquisition (grille) | Où c'est démontré |
|---|---|
| Bonnes pratiques (framework, paradigmes) respectées | §1 (monolithe modulaire) + §3 (NestJS/Next.js/TypeORM) |
| Prototype fonctionnel couvrant les fonctionnalités principales + user stories | §2 (espaces `/me` et `/admin`, epics IGA) |
| Composants d'interface présents et fonctionnels | §2 (app-shell, status-stepper, ui/) |
| Exigences de sécurité satisfaites | §5 (OIDC, RequireCapability, deny-by-default, audit) |
