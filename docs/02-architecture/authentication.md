# Méthodes d'authentification

> **Artefact SA / sécurité.** Comment ktayl-IAM authentifie ses appelants. Principe directeur :
> **l'identité est le périmètre** — l'authentification est **déléguée** (Authentik pour les humains) ou
> repose sur un **token court scopé émis par l'IAM** (machines) ; **aucun mot de passe n'est réimplémenté**,
> les secrets sont toujours **hashés** ou en **Vault**. Décisions liées : OIDC (archi), [ADR-020](./adr/000-index.md#adr-020)
> (workload), [ADR-025](./adr/000-index.md#adr-025) (rate limiting). Surface : contrat OpenAPI `/api/docs`.

Il y a **trois plans d'authentification** selon le type d'appelant, plus l'autorisation par-dessus.

## 1. Utilisateurs humains — OIDC (Authentik) + session

- **Protocole** : **OpenID Connect** via `passport-openidconnect` ; l'IdP est **Authentik**. L'app ne
  réimplémente jamais l'authentification (c'est le cœur du produit : déléguer à l'IdP).
- **Flux** : `GET /api/auth/login` → redirection Authentik → l'utilisateur s'authentifie (**login + MFA/TOTP**
  côté Authentik) → `GET /api/auth/callback` → une **session** est créée.
- **Session** : `express-session` **stockée en PostgreSQL** (`connect-pg-simple`, table `session`
  migration-owned) → 12-factor, survit à un redémarrage, compatible multi-replica. Cookie **httpOnly +
  sameSite=lax + secure** (prod) + TTL `SESSION_MAX_AGE_HOURS` (défaut 8 h). `trust proxy` activé (TLS
  terminé à l'ingress) pour que le cookie `secure` soit bien posé.
- **Claims → identité** : Authentik renvoie `groups` dans l'ID-token (provider `include_claims_in_id_token`
  + mapping du scope `groups`). La stratégie construit `AuthUser { username = matricule, groups, isAdmin }`.
  **`isAdmin`** = appartenance au groupe **« Platform Admins »** (dérivé des claims, **pas** un flag en base).
- **Gate de connexion (S008)** : tout utilisateur authentifié est admis (un employé peut être
  demandeur/approbateur) ; les privilèges viennent ensuite des guards.

## 2. Agents IA / workloads — OAuth2 client-credentials → token scopé (IGA-09)

- Une identité machine obtient un **token court** via `POST /api/oauth/token`
  (`grant_type=client_credentials`, `client_id` + `client_secret`).
- **ktayl-IAM est l'émetteur** : **JWT HS256** (clé de config), **TTL court** (≈ 300 s), `scope` = la politique
  **least-privilege** du service account. Le `client_secret` est stocké **scrypt-hashé** (jamais en clair),
  rendu **une seule fois** au mint.
- Validé par `WorkloadTokenGuard` (signature + expiration) + `@RequireScope('…')` → **deny + audit** hors
  scope. Plan **séparé** de la session humaine ([ADR-020](./adr/000-index.md#adr-020)).

## 3. Comptes de service / techniques — app-password Authentik (IGA-06)

- Pour le plan **SSO / groupes Authentik** : un **app-password token** est minté dans Authentik et stocké en
  **Vault-ref** (jamais la valeur en base). C'est le credential du compte de service pour l'API Authentik.

## 4. Intégration n8n — service-key (ADR-013)

- Le webhook de bind-back n8n est protégé par un **`X-IAM-Service-Key`** (depuis Vault→ESO) ;
  **fail-closed** si la clé n'est pas configurée (refuse tout).

## Autorisation (guards globaux, dans l'ordre d'exécution)

1. **`ThrottlerGuard`** — rate limiting (120 req/min/IP ; 30/min sur `/oauth/token`), [ADR-025](./adr/000-index.md#adr-025).
2. **`AuthenticatedGuard`** — exige une session ; **`@Public()`** exempte `/health`, `/auth/login`,
   `/auth/callback`, `/oauth/token`.
3. **`AdminGuard`** — exige `AuthUser.isAdmin` sur les routes **`@AdminOnly()`** (sinon 403).
4. **`@RequireScope`** — enforcement fin sur le plan workload.

## Durcissement JWT & brute-force (plan workload — IGA-09)

Le seul JWT du système est le token workload (HS256, `src/workload/workload-crypto.ts`). Les 7 bonnes
pratiques de durcissement, mappées à l'implémentation :

| # | Bonne pratique | État | Implémentation |
|---|---|:--:|---|
| 1 | **Max-retry + jail au login** | ✅/⚠️ | Login **humain = Authentik** (lockout/brute-force côté IdP ; IAM ne voit pas les mots de passe). Endpoint workload `/oauth/token` = **throttle 30/min** + secret vérifié **temps constant** (`timingSafeEqual`). Pas de verrou-après-N sur le workload → compensé par le rate-limit + secret 256-bit. |
| 2 | **Chiffrement des données sensibles** | ✅ | **Transit** : TLS à ingress-nginx + cookie `httpOnly`/`secure`(prod)/`sameSite:lax`. **Secrets** : client-secret **scrypt-hashé salé**, jamais en clair ; tokens/app-password via **Vault→ESO**. |
| 3 | **Bon secret JWT (brute-force dur)** | ✅ | HS256 avec `WORKLOAD_TOKEN_SIGNING_KEY` (Vault en prod). Blank → feature **fail-closed**. `validateEnv` **refuse de booter** si une clé est renseignée mais **< 32 car.** (≈256 bits) — idem `HR_LIFECYCLE_SIGNING_KEY` (HMAC des événements NATS). |
| 4 | **Ne pas prendre l'algo du header — l'imposer backend** | ✅ | `verifyToken` calcule la signature attendue avec **HMAC-SHA256 codé en dur**, la vérifie **d'abord**, puis rejette tout header `alg !== 'HS256'`. Le `alg` du header ne sélectionne jamais l'algo → immunisé `alg:none` / algorithm-confusion. |
| 5 | **Expiration la plus courte possible** | ✅ | TTL **300 s** par défaut, plancher 30 s (`Math.max(30, …)`) ; `exp` vérifié à chaque appel. |
| 6 | **Pas de données sensibles dans le payload** | ✅ | Payload = `{ sub: client_id, scope, iat, exp }` — aucun secret, aucune PII. |
| 7 | **Payload petit** | ✅ | 4 claims, HS256 compact base64url. |

## Synthèse

| Appelant | Méthode | Validation |
|---|---|---|
| **Humain** | OIDC Authentik + **session cookie** (Postgres) | `AuthenticatedGuard` (`req.isAuthenticated()`) |
| **Agent / workload** | **OAuth2 client-credentials** → JWT HS256 scopé | `WorkloadTokenGuard` + `@RequireScope` |
| **Compte de service** | app-password Authentik (Vault-ref) | Authentik (plan SSO / groupes) |
| **Intégration n8n** | service-key `X-IAM-Service-Key` | `ServiceKeyGuard` (fail-closed) |

## Pourquoi c'est robuste (points de défense)

- **Pas de credential réimplémenté** : humains = IdP (Authentik + MFA) ; machines = token court scopé.
- **Secrets jamais en clair** : session en Postgres, secret workload **scrypt**, tokens Authentik/Vault en
  **Vault-ref**, clés via ESO→Vault.
- **Moindre privilège partout** : `isAdmin` par groupe, scopes workload, four-eyes sur les octrois.
- **Blast radius réduit** : token workload à TTL court + rate limiting sur le point de brute-force.

## Durcissement réseau & OAuth (transport + flow)

Les bonnes pratiques de durcissement réseau/OAuth, mappées à l'implémentation :

| # | Bonne pratique | État | Implémentation |
|---|---|:--:|---|
| 1 | **Access control + throttling (DDoS/brute-force)** | ✅ | `@nestjs/throttler` **120/min/IP** + **30/min sur `/oauth/token`** ; guards en chaîne default-deny. |
| 2 | **HTTPS server-side + ciphers sûrs** | ⚖️ délégué | TLS terminé à **ingress-nginx** (pod en HTTP derrière le proxy, `trust proxy=1`) ; ciphers = config ingress (plateforme), l'app n'expose jamais de clair. |
| 3 | **HSTS (anti SSL-strip)** | ✅ | `helmet()` → `Strict-Transport-Security` par défaut (max-age 180 j + includeSubDomains). |
| 4 | **Pas de directory listing** | ✅ | L'API ne sert **aucun répertoire statique** (0 `ServeStatic`/`express.static`). |
| 5 | **API privées depuis sources safe-listées** | ✅ (réseau) | « Identité = périmètre » (SSO + Tailscale/Cloudflare) + **NetworkPolicy ingress** default-deny + allowlist (ingress-nginx, n8n, intra-ns) = l'équivalent L3/L4 d'un safelist d'IP → `integration/network/`. Writeback n8n aussi `X-IAM-Service-Key` au L7. |
| 6 | **OAuth : `redirect_uri` validé côté serveur** | ✅ délégué | **Authentik** valide contre les redirect_uris enregistrées ; l'app a un `callbackURL` **fixe** ; le grant workload est **client-credentials → aucun redirect_uri**. |
| 7 | **Éviter `response_type=token`, utiliser `code`** | ✅ | `passport-openidconnect` = **authorization code flow** ; pas d'implicit. |
| 8 | **`state` (anti-CSRF)** | ✅ | `SessionStateStore` par défaut → `state` généré + vérifié (+ `nonce`). |
| 9 | **Scope par défaut + validé par application** | ✅ | OIDC défaut `openid profile email groups` ; workload : défaut = scopes du compte, sinon **intersection** (jamais au-delà) ; `@RequireScope` validé à chaque endpoint. |

> **#2/#6 sont correctement *délégués*** (ingress-nginx pour le TLS, Authentik pour le redirect_uri) — la
> bonne couche, pas un manque. **#5** est une décision d'architecture (identité-périmètre) rendue
> *load-bearing* par la NetworkPolicy ; l'IP-safelist L7 (`whitelist-source-range`) reste le trigger si un
> path devenait exposé à Internet.

## Sécurité des sorties & monitoring

Bonnes pratiques de sécurité des réponses + supervision, mappées à l'implémentation :

| # | Bonne pratique | État | Implémentation |
|---|---|:--:|---|
| 1 | `X-Content-Type-Options: nosniff` | ✅ | `helmet` (défaut). |
| 2 | `X-Frame-Options: DENY` | ✅ | `helmet({ frameguard: { action: 'deny' } })` + CSP `frame-ancestors 'none'` (`src/common/security-headers.ts`). |
| 3 | CSP `default-src 'none'` | ✅ | CSP `default-src 'none'` ; seules quelques directives ouvertes pour le rendu de Swagger UI (`/api/docs`) — les réponses API sont du JSON (CSP sans effet sur elles). |
| 4 | Retirer les en-têtes de fingerprinting | ✅ | `helmet` supprime `X-Powered-By`. |
| 5 | Forcer le content-type des réponses | ✅ | NestJS → `application/json` (vérifié par test L4). |
| 6 | Ne pas renvoyer de données sensibles (creds/token) | ✅ | `AllExceptionsFilter` ne fuit rien (500 générique, log serveur) ; le hash du secret n'est jamais renvoyé ; le secret workload est rendu **une seule fois** à la création (comportement OAuth2 voulu, jamais re-récupérable). |
| 7 | Codes de réponse adaptés à l'opération | ✅ | 200/201/400/401/403/404/409/422 (cf. `rest-api-design.md`). |
| 8 | Tous les endpoints derrière l'auth (broken-auth) | ✅ | `AuthenticatedGuard` + `AdminGuard` en **APP_GUARD default-deny** ; chaque `@Public` est login/health **ou** porte un guard alternatif (`WorkloadTokenGuard` / `ServiceKeyGuard`) — aucun endpoint ouvert par accident. |
| 9 | Pas d'ID personnel dans les URLs | ⚖️ | Tout utilise des **UUID**, sauf `/access/users/:matricule` (matricule = n° d'employé interne 6 chiffres, **admin-only**, ni PII-grade ni secret). Décision assumée : le matricule est la clé naturelle du who-has-what. |
| 10 | Préférer UUID aux IDs auto-incrémentés | ✅ | Toutes les PK = `@PrimaryGeneratedColumn('uuid')`. |
| 11 | Debug OFF en production | ✅ | `NODE_ENV=production` ; filtre d'erreur sans stack ; pas d'endpoint debug (Swagger UI derrière SSO + NetworkPolicy). |
| 12 | Stack non-exécutable | ⚖️ délégué | OS/conteneur + seccomp `RuntimeDefault` (Gatekeeper plateforme). |
| 13 | Logs centralisés | ✅ délégué | app → stdout (NestJS Logger) → collecte centrale **Loki/Grafana** (plateforme). |
| 14 | Agents de supervision requêtes/réponses/erreurs | ✅ | **Piste d'audit** applicative (`AuditService`, chaque mutation/déni) + observabilité plateforme (Prometheus/Grafana). |
| 15 | Alertes | ✅ délégué | Alertmanager + la boucle SDLC (plateforme). |
| 16 | Ne pas logger de données sensibles | ✅ | Vérifié : aucun secret/token/mot de passe loggé (le log « set initial password » ne journalise que le username). |
| 17 | IDS/IPS | ⚖️ délégué | Cilium/Hubble + NetworkPolicies (plateforme). |

> Les ⚖️ (#12/#13/#15/#17) sont **délégués à la couche plateforme** (OS/k8s/observabilité) — la bonne
> couche. **#9** est une décision assumée (matricule = clé métier interne, pas une PII). Tout le reste est
> **dans l'app** et vérifié (headers testés en L4, couverture d'auth par `@Public` audité, 0 log sensible).
