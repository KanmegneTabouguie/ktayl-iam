# Enforcement des accès & PIM

> **Artefact SA.** Comment un rôle octroyé est **réellement appliqué** sur l'application/le système, comment
> le **vérifier**, et comment **PIM** applique un rôle privilégié juste-à-temps. Complète
> [cycle de vie d'un rôle](./role-lifecycle.md), [authentification](./authentication.md),
> [autorisation](./authorization.md). Principe : **ktayl-IAM pilote l'identité, Authentik applique.**

## La chaîne d'enforcement

```mermaid
flowchart LR
    G["Octroi (four-eyes)\nassignment active"]
    S["ktayl-IAM: sync.provision\naddUserToGroup(authentikGroupRef)"]
    AK["Authentik\ngroupe + binding Application↔groupe\n+ policy de tier (IGA-08)"]
    L["Login applicatif (OIDC/SSO)\nAuthentik accorde/refuse"]
    R["Réconciliation horaire\nDB = source de vérité"]
    G --> S --> AK --> L
    R -.heals.-> AK
```

1. **ktayl-IAM possède l'appartenance** — l'octroi écrit l'assignment puis `sync.provision` →
   `addUserToGroup(user, role.authentikGroupRef)`. L'app ne connaît jamais ktayl-IAM ; elle voit **le groupe
   Authentik**.
2. **Authentik applique** — l'application cible s'authentifie **via Authentik** (OIDC/SSO ou forward-auth
   proxy) et son **Application est gatée sur le groupe** (binding Application↔groupe, **deny-by-default**,
   ADR-003) — ou l'app lit le claim `groups`. **Au login, Authentik vérifie l'appartenance → accorde/refuse.**
   C'est là que le rôle est *appliqué*.
3. **Accès conditionnel (IGA-08)** — le **tier** de l'app sélectionne une **policy Authentik** liée à
   l'Application **au provisioning** (`ensureBoundById`, best-effort depuis le sync + réconciliation horaire).
   Un tier `restricted` **doit** avoir une policy (SEC-C2, fail-safe) → MFA/risk appliqués par Authentik.
4. **Réconciliation horaire** — la **DB est la source de vérité** : ré-ajoute une appartenance supprimée à la
   main, **alerte/retire** les ajouts hors-plateforme → l'enforcement ne dérive pas.

## Comment s'assurer que c'est appliqué (vérification)

| Moyen | Ce que ça montre |
|---|---|
| **who-has-what live** — `GET /access/me` / `/access/users/:matricule` | `forUserComplete` **fusionne les grants gouvernés avec les groupes Authentik LIVE** (`getUserGroups`), taggés `Governed` / `Birthright` / `Direct` → un grant gouverné absent en live = **mismatch visible** |
| **rapport de réconciliation** — `sync.reconcile()` / `lastReport()` | `driftCount` + ce qui a été corrigé/alerté |
| **binding accès conditionnel** — `authentik_policy_ref` sur l'app + reconcile | la policy du tier est bien liée à l'Application |
| **au niveau app** | login réel → accès accordé/refusé par Authentik (groupe + policy) |

> ⚠️ **Prérequis** : l'enforcement « live » exige le **token API Authentik configuré**. S'il est vide,
> `provision` passe en `markPending` (l'écriture d'appartenance est mise en file ; la réconciliation
> l'applique une fois le token en place). L'**enforcement lui-même** (binding app↔groupe + policy de tier)
> vit **dans Authentik**.

## PIM — un rôle privilégié appliqué **juste-à-temps**

Un rôle privilégié n'est **jamais** un accès permanent :

1. **Flag** — `markPrivileged` (policy d'activation : fenêtre max, approbation ?, step-up MFA ?).
2. **Éligibilité** — l'utilisateur reçoit un assignment **`eligible`** qui **ne porte AUCUNE appartenance
   Authentik** (le `PimService` ne dépend volontairement pas du sync → un éligible ne peut jamais être
   provisionné).
3. **Activation** — `POST /pim/activations` (`roleId` + **raison** + `hours ≤ max`) :
   - rôle **non-gated** → ouvre la fenêtre + **provisionne immédiatement** (réutilise S005 → ajout au groupe)
     → accès appliqué **pour la fenêtre** ;
   - rôle **gated** → reste `pending` jusqu'à **approbation + step-up MFA frais** (S033), puis provisionne.
4. **Expiry automatique** — un sweep planifié (S034) **retire l'appartenance** en fin de fenêtre → accès
   **dé-appliqué automatiquement** (désactivation anticipée possible).

→ L'accès PIM est appliqué **uniquement pendant une fenêtre active et bornée**, jamais en standing.

**Vérifier PIM :** `/me/privileged` (éligibilités + fenêtres actives + temps restant) · l'audit d'activation ·
le sweep d'expiry.

## En une phrase

> **ktayl-IAM pilote l'identité** (appartenances de groupe + policies) ; **Authentik applique** (binding
> app↔groupe + policy de tier, deny-by-default) **au login** ; la **réconciliation** garantit réel = DB ;
> **PIM** n'applique un rôle privilégié **que le temps d'une fenêtre JIT** puis le retire.
