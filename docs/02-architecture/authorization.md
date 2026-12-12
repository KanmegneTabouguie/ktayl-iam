# Modèle d'autorisation

> **Artefact SA / sécurité.** Comment ktayl-IAM **autorise** (distinct de l'[authentification](./authentication.md)).
> Il faut distinguer deux choses : **(A)** comment l'API autorise ses propres appelants, et **(B)** le modèle
> d'autorisation que le produit **gouverne** pour le reste du SI (sa raison d'être). Le fil : **moindre
> privilège** + **le serveur est la seule vraie barrière** (l'UI ne fait que du gating cosmétique).

## A. Comment l'API ktayl-IAM autorise ses appelants

### 1. RBAC par groupe (gros grain) — `@AdminOnly` + `AdminGuard`
Rôle **binaire admin vs utilisateur** : `isAdmin` = appartenance au groupe **« Platform Admins »** (claim
OIDC, **pas** un flag en base). Les ~14 contrôleurs de gouvernance sont `@AdminOnly()` → **403** sinon.

### 2. Autorisation par **scope** (grain fin, machines) — `@RequireScope` + `WorkloadTokenGuard`
Plan workload/agent (IGA-09) : chaque endpoint protégé exige un **scope OAuth2** (`contracts:read`…) porté
par le token ; hors-scope → **403 + audit**. Autorisation **par action/ressource** (ABAC-flavored).

### 3. Autorisation **relationnelle / par ownership** (le cœur, dans la logique métier)
La décision dépend de la **relation de l'acteur à la ressource**, pas d'un « admin peut tout ». Enforcé
**côté serveur** (`ForbiddenException`) :

| Règle | Exemple |
|---|---|
| **four-eyes / no self-approval** | « the requester cannot approve their own request » · « no self-review (SEC-RC2) » · « no self-approval of a SoD exception (SEC-SOD2) » |
| **self-scoping** | « you can only request/cancel/view your **own** … » |
| **ownership** | « only the account **owner** may recertify » · « only the assigned **reviewer** may decide » |
| **éligibilité PIM** | « you are not eligible for this role » · « you are not the designated approver for this activation » |

### 4. Service-key — `ServiceKeyGuard`
Le webhook n8n (ADR-013) est autorisé par un `X-IAM-Service-Key` (Vault→ESO), **fail-closed**.

### 5. Gating par **capacités** (frontend) — UI uniquement
`capabilitiesFor()` / `can()` masquent les liens/actions non autorisés (pas de lien mort / 403). **Défense en
profondeur** : le serveur ré-applique toujours l'autorisation ; l'UI ne fait que l'anticiper.

> **Honnêteté de périmètre :** pas de table de permissions granulaire côté serveur. L'autorisation serveur =
> **rôle admin (groupe) + scopes OAuth2 + règles d'ownership/relation**. Volontaire et suffisant ; un RBAC
> à permissions fines serait du sur-engineering pour le périmètre actuel (revisit si besoin).

## B. Le modèle d'autorisation **gouverné** pour le SI

La raison d'être de l'IAM — l'autorisation qu'il **administre** pour les autres applications :

| Contrôle | Rôle |
|---|---|
| **RBAC par application** | `Application → Rôle → Assignation` → provisionné en **groupe Authentik** (le login applique le rôle) ; moindre privilège + birthright |
| **Double approbation (four-eyes)** | octroi = manager + role owner, jamais une seule personne |
| **SoD** | octroi **refusé fail-closed** sur combinaison toxique (exception four-eyes time-boxée) |
| **PIM** | élévation **juste-à-temps** pour les rôles privilégiés (fenêtre bornée, step-up MFA) |
| **Accès conditionnel** (IGA-08) | tier de l'app → policy Authentik (MFA / risk) |
| **Recertification** (IGA-03) | ré-autorisation périodique ; révocation auto si non-revue |
| **Workload authz** (IGA-09) | politique scopes least-privilege sur les identités machine |

## Synthèse

| Niveau | Méthode | Mécanisme |
|---|---|---|
| Route (humain) | **RBAC par groupe** (admin) | `AdminGuard` + `@AdminOnly` |
| Action (machine) | **Scope OAuth2** | `WorkloadTokenGuard` + `@RequireScope` |
| Métier | **Ownership / relationnel** (four-eyes, self-scoping, éligibilité) | checks serveur (`ForbiddenException`) |
| UI | **Capacités** (gating) | `capabilitiesFor()` / `can()` |
| SI gouverné | **RBAC + four-eyes + SoD + PIM + conditional access + recert** | le produit lui-même |

En une phrase : **RBAC par groupe à la porte, scopes OAuth2 pour les machines, autorisation
relationnelle/ownership (four-eyes, moindre privilège) dans le métier** — pendant que le produit *administre*
un **RBAC gouverné** (four-eyes / SoD / PIM / recert) pour tout le SI.
