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
| **`owner`** | **matricule obligatoire** = le **2ᵉ approbateur** (four-eyes). Imposé à 3 niveaux : DTO + check service + colonne NOT NULL → *un rôle ne peut jamais exister sans owner* |
| `authentikGroupRef` | le **groupe Authentik** dans lequel ce rôle provisionne (l'autorité qu'il porte) |
| `description?` | optionnel |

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
2. **Demande** — `/me/request` → `POST /requests { roleId }` → demande `pending` avec **2 legs** (manager
   résolu via HR, + role **owner**).
3. **Double approbation** (four-eyes) + contrôle **SoD** (refus fail-closed si paire toxique).
4. **Provisioning** — l'assignation est écrite → `sync.provision` ajoute l'utilisateur au groupe
   `authentikGroupRef` → **accès effectif au prochain login** (Authentik applique le binding Application↔groupe).
5. **Évidence** — visible dans le who-has-what (`GET /access/users/:matricule`).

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
