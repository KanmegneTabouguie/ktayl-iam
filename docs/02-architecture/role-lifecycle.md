# Onboarding d'une application & cycle de vie d'un rôle

> **Artefact SA.** Comment une application et ses rôles entrent dans le catalogue ktayl-IAM et deviennent
> **accessibles** (demandables → octroyés → appliqués au login). Pendant des pages
> [authentification](./authentication.md) et [autorisation](./authorization.md). Modèle :
> **Application → Rôle → Assignation** (provisionnée en **groupe Authentik**).

## Vue d'ensemble

```mermaid
flowchart LR
    A["1. Cataloguer l'app\nPOST /applications (admin)\nname · tier · authentikAppRef"]
    B["2. Définir le rôle\nPOST /applications/:id/roles (admin)\nname · owner · authentikGroupRef"]
    C["3. Demander\n/me/request -> POST /requests"]
    D["4. Four-eyes (+ SoD)\nmanager + role owner"]
    E["5. Provisioning\nsync -> groupe Authentik"]
    F["6. Accès au login\nAuthentik applique le binding"]
    A --> B --> C --> D --> E --> F
```

## 1. Cataloguer l'application (prérequis)

`POST /api/applications` (**admin**) — `CreateApplicationDto` :

| Champ | Rôle |
|---|---|
| `name` | nom unique (2–120) |
| `tier` | `public` / `internal` / `restricted` → pilote l'accès conditionnel (IGA-08) |
| `authentikAppRef` | le **slug de l'Application Authentik** gouvernée (l'objet d'enforcement) |
| `description?` | optionnel |

La row d'application est l'**enregistrement de gouvernance** (source de vérité du catalogue).

## 2. Définir les rôles de l'application

`POST /api/applications/:id/roles` (**admin**) — `CreateRoleDto` :

| Champ | Rôle |
|---|---|
| `name` | nom du rôle, **unique par app** (`uq_role_app_name`) |
| `scope?` | **pays / BU** du rôle (ADR-026) — `global` par défaut, ou un code **ISO-3166 pays** (`fr`, `de`…) / BU (2–8 car.). Sépare le *pays* du *rôle* → la même plateforme sert plusieurs pays |
| `accessLevel?` | **`read`** (consultation) \| **`write`** (actions mutantes) (ADR-029). Défaut déduit du nom (viewer/lecteur/… → read, sinon write). **Gouvernance** : l'app cible applique (scope pour underwriting `policy:read\|write`, matrice de rôles pour claims) ; suffixe `-r`/`-w` dans le code |
| **`owner`** | **matricule obligatoire** = le **2ᵉ approbateur** (four-eyes). Imposé à 3 niveaux : DTO + check service + colonne NOT NULL → *un rôle ne peut jamais exister sans owner* |
| `authentikGroupRef` | le **groupe Authentik** dans lequel ce rôle provisionne (l'autorité qu'il porte) |
| `description?` | optionnel |

> **`code` (ADR-026) généré automatiquement.** À la création, le service calcule un **code métier unique**
> `ktayl-<scope>-<app>-<role>` (unicité garantie par l'index partiel `uq_role_code`). C'est la **clé lisible**
> qui sert à chercher/demander un rôle (voir *Nomenclature & exemples* ci-dessous). Le `authentikGroupRef`
> (enforcement) reste **inchangé** — le `code` est une clé de *gouvernance* posée par-dessus, pas un renommage.

> **Le groupe Authentik n'est pas créé au moment de la définition du rôle.** `catalog.service.addRole`
> n'écrit que la row de catalogue ; `ensureGroup` est appelé **paresseusement au provisioning** (au 1ᵉʳ
> octroi → `addUserToGroup` crée le groupe si absent, idempotent). Le **réconciliateur horaire** gouverne
> ensuite ces groupes (anti-dérive, `authentikGroupRef`s du catalogue = les groupes gouvernés).

**Deux chemins de création :**
1. **API / UI admin** (`/admin`) — les POST ci-dessus.
2. **Migrations de seed** (`SeedCatalogApps`, `SeedKtaylCoreRoles`, `SeedPlatformToolsCatalog`) — pour les
   apps/rôles connus d'avance.

## 3. Le rôle devient « accessible »

Dès que la row existe **avec un owner**, le rôle est **demandable** :

1. **Browse** — `GET /applications` est ouvert à tout utilisateur authentifié (les requesters voient le
   catalogue ; les POST restent admin).
2. **Demande** — `/me/request` → `POST /requests { roleId }` **ou** `{ roleCode }` (ADR-026 — le serveur
   résout le code → UUID : 400 si ni l'un ni l'autre, 404 si le code est inconnu) → demande `pending` avec
   **2 legs** (manager résolu via HR, + role **owner**). Recherche préalable : `GET /roles?q=&app=&scope=`.
3. **Double approbation** (four-eyes) + contrôle **SoD** (refus fail-closed si paire toxique).
4. **Provisioning** — l'assignation est écrite → `sync.provision` ajoute l'utilisateur au groupe
   `authentikGroupRef` → **accès effectif au prochain login** (Authentik applique le binding Application↔groupe).
5. **Évidence** — visible dans le who-has-what (`GET /access/users/:matricule`).

## Nomenclature & exemples (ADR-026)

**Trois identifiants, trois usages** (ne pas les confondre) :

| Identifiant | Unicité | Usage |
|---|---|---|
| `id` (UUID) | **globale** (clé primaire) | identifiant machine stable — sûr pour une demande/API |
| `code` | **globale** (`uq_role_code`) | clé **métier lisible** — recherche + demande par un humain, désambiguïse le pays |
| `name` | **par app** seulement | libellé affiché dans le contexte de son app (ambigu seul) |
| `authentikGroupRef` | **non unique** (volontaire) | groupe d'enforcement Authentik (plusieurs rôles → un groupe) |

**Format du code :** `ktayl-<scope>-<app>-<role>-<r|w>` (tout en kebab-case, ADR-026/029).

- `scope` = `global` (transverse) **ou** un pays **ISO-3166** (`fr`, `de`, `es`…) **ou** une BU (2–8 car.).
- `app` = la référence de l'application (`authentikAppRef`), ex. `core`, `grafana`.
- `role` = le `name` du rôle slugifié.
- `<r|w>` = **niveau d'accès** (ADR-029) : `r` = read (consultation), `w` = write (mutations). Ex.
  `ktayl-fr-core-underwriter-w` (écriture) vs `ktayl-fr-core-underwriter-viewer-r` (lecture).

**Exemples :**

| Rôle métier | `scope` | `code` |
|---|---|---|
| Souscripteur, filiale France | `fr` | `ktayl-fr-core-underwriter` |
| Souscripteur, filiale Allemagne | `de` | `ktayl-de-core-underwriter` |
| Gestionnaire sinistres, France | `fr` | `ktayl-fr-core-claims-handler` |
| Lecteur Grafana (transverse) | `global` | `ktayl-global-grafana-viewer` |
| Admin plateforme (transverse) | `global` | `ktayl-global-core-platform-admin` |

> **Pourquoi `fr`/`de` et pas un rôle « souscripteur FR » distinct :** le pays est un **facteur** (`scope`),
> pas une partie du nom. La même plateforme IAM héberge ainsi `ktayl-fr-core-underwriter` et
> `ktayl-de-core-underwriter` **sans collision**, et un opérateur filtre par pays (`GET /roles?scope=fr`) —
> c'est l'extension internationale sans refonte du modèle.

**Rechercher puis demander :**

```http
GET  /api/roles?q=underwriter&scope=fr      → [{ id, code:"ktayl-fr-core-underwriter", name, scope:"fr", application, privileged }]
POST /api/requests { "roleCode": "ktayl-fr-core-underwriter", "requesterId": "100001" }   # ou { "roleId": "<uuid>" }
```

## Options au niveau rôle

- **PIM (IGA-07)** — un rôle marqué **privilégié** (`markPrivileged`) n'octroie **pas** d'accès permanent :
  **activation juste-à-temps** (fenêtre bornée + step-up MFA).
- **Accès conditionnel (IGA-08)** — le **tier** de l'app → policy Authentik (MFA / risk), liée au provisioning.
- **SCIM (IGA-04)** — si l'app est SCIM-enabled, le provisioning fan-out crée aussi le compte distant.

## En résumé

> **Admin : (1) cataloguer l'app** (`name`, `tier`, `authentikAppRef`) → **(2) définir le rôle** (`name`,
> **`owner`**, `authentikGroupRef`). Dès lors le rôle est **demandable** → **four-eyes (+ SoD)** →
> **provisionné dans le groupe Authentik** → **accessible au login**. Le groupe Authentik est créé
> automatiquement au 1ᵉʳ octroi ; le réconciliateur le maintient.
