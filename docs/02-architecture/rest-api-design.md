# REST API design — conformité aux bonnes pratiques

> **Artefact SA.** Audit de l'API ktayl-IAM (NestJS, ~73 endpoints) face aux bonnes pratiques REST :
> nommage des ressources, versioning, erreurs/statuts, sécurité. Décisions d'architecture associées :
> [ADR-024](./adr/000-index.md#adr-024) (maturité REST / HATEOAS), [ADR-025](./adr/000-index.md#adr-025)
> (rate limiting / erreurs / versioning). Contrat machine : **OpenAPI** à `/api/docs` + `backend/api/openapi.json`.

## 1. Nommage des ressources ✅

| Règle | État | Preuve |
|---|---|---|
| Noms (pas de verbes) | ✅ | `/applications`, pas `/getUsers` — 0 verbe dans les URI |
| Pluriel pour les collections | ✅ | `applications`, `requests`, `service-accounts`, `recertifications` |
| Hiérarchie | ✅ | `/applications/:id/roles`, `/sod/rules`, `/pim/activations` |
| Hyphens / casse cohérente | ✅ | kebab-case partout (`service-accounts`, `workload-credential`) — ni camelCase ni snake_case |

## 2. Versioning ⚖️ (choix assumé)

Pas de préfixe `/v1`. **Décision** ([ADR-025](./adr/000-index.md#adr-025)) : consommateur **first-party
version-locké** (le frontend Next.js, même repo, même artefact) + **contrat OpenAPI** partagé et drift-checké
→ des versions parallèles n'apporteraient rien. Le `setGlobalPrefix('api')` laisse la porte ouverte à
`/api/v2` en une ligne. **Trigger de révision :** un consommateur tiers qui doit évoluer indépendamment.

## 3. Erreurs & statuts ✅

| Règle | État | Preuve |
|---|---|---|
| Codes HTTP standards | ✅ (point fort) | 409×68 · 403×60 · 404×55 · 400×26 · 401×24 · **422×20** · 201/200 |
| Corps d'erreur standardisé | ✅ | `AllExceptionsFilter` global → `{ error: { code, message, details } }` ; la validation peuple `details` ; les 500 sont loggés sans fuite ([ADR-025](./adr/000-index.md#adr-025)) |

```json
{ "error": { "code": 400, "message": "Validation failed",
  "details": [ { "issue": "email must be an email" } ] } }
```

## 4. Sécurité ✅

| Règle | État | Preuve |
|---|---|---|
| Authentification | ✅ | OIDC Authentik (session) + **OAuth2 client-credentials** (JWT) pour le plan workload |
| Autorisation | ✅ | guards globaux (`AuthenticatedGuard` + `AdminGuard`) + `@RequireScope` (workload) |
| SQL injection | ✅ | TypeORM **paramétré** — 0 concaténation SQL brute (hors migrations) |
| XSS / en-têtes | ✅ | `helmet()` + CORS restreint + API JSON + validation `whitelist` (strip des champs inconnus) |
| DDoS / rate limiting | ✅ | `@nestjs/throttler` — 120 req/min/IP par défaut, **30/min sur `/oauth/token`** ([ADR-025](./adr/000-index.md#adr-025)) |
| Secrets | ✅ | jamais en clair : Authentik app-password via Vault-ref ; secret workload **scrypt-hashé** ; tokens Vault→ESO |

## 5. Interface uniforme / HATEOAS ⚖️

Niveau **2 de Richardson** (ressources + verbes + statuts + contrat OpenAPI). Les **listes non bornées** sont
**paginées** avec liens de navigation (`/access/audit` → `{ data, page, limit, total, links:{self,next,prev} }`,
[ADR-024](./adr/000-index.md#adr-024)). Les **liens hypermédia dans le corps des ressources** (Niveau 3) sont
**hors scope assumé** (consommateur first-party + OpenAPI = contrat) ; trigger = client tiers.

## 6. Communication frontend ↔ backend — pas de temps-réel (choix assumé) ⚖️

**Il n'y a aucune API temps-réel entre le frontend et le backend.** La communication est **100 % REST
request/response**, same-origin via le proxy BFF Next.js (`/api/*`, cookie de session). Vérifié dans le code :

| Primitive temps-réel | Présent ? |
|---|:--:|
| WebSocket / socket.io | ❌ 0 |
| **SSE** / `EventSource` (`@Sse`) | ❌ 0 |
| GraphQL subscriptions | ❌ 0 (pas de GraphQL) |
| Long-polling | ❌ 0 |
| Polling périodique (`refetchInterval`, `setInterval`, SWR/react-query) | ❌ 0 |

- **Un seul client** : `fetch()` dans `frontend/src/lib/api.ts`.
- **Fraîcheur = pull à la demande** : la donnée est chargée au montage (`useEffect`) puis re-tirée
  **explicitement après une action** via un `reload()` (ex. `use-access-data.ts` recharge après une soumission).
  C'est l'action utilisateur qui déclenche le fetch, **jamais un push serveur**.

**Pourquoi c'est cohérent (pas un manque).** Le domaine IAM/IGA est **transactionnel et à cadence humaine**
(demander un accès, approuver, recertifier) — pas un flux live. Un canal WebSocket/SSE vers le navigateur
ajouterait un état serveur persistant, de l'auth sur le canal et de la surface d'attaque **pour aucun besoin
d'affichage continu**. Même logique « consommateur first-party, pas de besoin live » que les choix
versioning/HATEOAS ([ADR-024](./adr/000-index.md#adr-024) / [ADR-025](./adr/000-index.md#adr-025)).

**Trigger de révision → SSE (pas WebSocket).** Le jour où une vue devrait refléter un changement **initié par
un autre acteur** sans action de l'utilisateur (tableau d'approbations qui bouge quand *un collègue* approuve ;
notification live de fin de fenêtre PIM), le bon ajout serait **Server-Sent Events** (`@Sse` NestJS →
`EventSource`) : le besoin est **unidirectionnel serveur→client**, donc SSE est plus simple et moins coûteux
que WebSocket (bidirectionnel inutile ici). Non nécessaire aujourd'hui.

> **Distinct du temps-réel inter-services.** Le seul « temps-réel » du système est **serveur-à-serveur** —
> **NATS JetStream** (backbone Joiner/Mover/Leaver signé) + **webhook n8n** (seam d'intégration, ADR-013) —
> et n'est **jamais exposé au navigateur**. Les jobs `@Cron` (réconciliateurs, *leaver sweep*, expiry PIM)
> sont du *polling serveur* de guérison de dérive, pas une API temps-réel.

## Synthèse

| Domaine | Verdict |
|---|---|
| Nommage des ressources | ✅ conforme |
| Erreurs & statuts | ✅ conforme (codes + corps standardisé) |
| Sécurité (authn/authz/SQLi/XSS/DDoS/secrets) | ✅ conforme |
| Versioning | ⚖️ choix documenté (OpenAPI + first-party) |
| HATEOAS complet | ⚖️ choix documenté (Niveau 2 + pagination-links) |
| Temps-réel frontend↔backend | ⚖️ aucun (REST pull) — justifié ; trigger = SSE si push multi-acteur |

> Les ⚖️ sont des **décisions d'architecture justifiées** (ADR-024/025) avec trigger de révision, pas des
> oublis — la bonne posture à défendre à l'oral.
