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

## Synthèse

| Domaine | Verdict |
|---|---|
| Nommage des ressources | ✅ conforme |
| Erreurs & statuts | ✅ conforme (codes + corps standardisé) |
| Sécurité (authn/authz/SQLi/XSS/DDoS/secrets) | ✅ conforme |
| Versioning | ⚖️ choix documenté (OpenAPI + first-party) |
| HATEOAS complet | ⚖️ choix documenté (Niveau 2 + pagination-links) |

> Les deux ⚖️ sont des **décisions d'architecture justifiées** (ADR-024/025) avec trigger de révision, pas des
> oublis — la bonne posture à défendre à l'oral.
