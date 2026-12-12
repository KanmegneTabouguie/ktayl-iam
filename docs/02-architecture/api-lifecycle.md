# Gestion du cycle de vie de l'API (API Lifecycle Management)

> **Artefact SA.** Comment l'API REST de ktayl-IAM est **planifiée, conçue, testée, déployée, versionnée
> puis dépréciée/retirée** — et avec quel outillage à chaque étape. Complète
> [REST API design](./rest-api-design.md). Décision associée :
> [ADR-027](./adr/000-index.md#adr-027) (politique de dépréciation + signalisation RFC 8594).

L'API est traitée **comme un produit** : un contrat (OpenAPI) qui naît, évolue sous contrôle, et finit par
être retiré proprement — pas une surface qui dérive au gré des commits. Les 7 étapes ci-dessous sont
chacune **outillées**, pas seulement décrites.

## Les 7 étapes mappées à l'outillage réel

| Étape | Outillage dans ktayl-IAM | Preuve |
|---|---|---|
| **1. Plan** | PRD + architecture + NFR + menace (BMAD) | `solution-architecture.md`, `nfr-register.md`, `threat-model.md`, 27 ADR |
| **2. Design** | Contrat **OpenAPI** committé + **Swagger UI** + nommage ressources | `backend/api/openapi.json` (74 paths), `/api/docs`, [ADR-024/025](./adr/000-index.md#adr-024) |
| **3. Test** | Pyramide **L0→L4** + **L3 contrat** (ajv ↔ OpenAPI) + **L5 QA gate** | `tests-unitaires` (bloc 2), job CI `L2+L3+L4` |
| **4. Déploiement** | CI (lint/build/test/drift) + image + **release-please SemVer** + cosign/SBOM | `.github/workflows/ci.yml`, `CHANGELOG.md` |
| **5. Sécurité** | authn OIDC + M2M · `@RequireScope` · **rate-limit** · erreurs standardisées · helmet | [ADR-025](./adr/000-index.md#adr-025), `owasp-top10` (bloc 2) |
| **6. Évolution / versioning** | **SemVer** (release-please) + `API_CONTRACT_VERSION` découplé + **drift-check** CI | `src/openapi.ts`, [ADR-025](./adr/000-index.md#adr-025) |
| **7. Dépréciation / retrait** | **`@Deprecated()`** → OpenAPI `deprecated` + **headers RFC 8594** + fenêtre + drift-check garde-fou | [ADR-027](./adr/000-index.md#adr-027), `src/common/deprecation.*` |

## Le garde-fou du contrat (étapes 2/3/6)

Le **contrat OpenAPI est committé** (`backend/api/openapi.json`) et la CI le **régénère puis échoue sur toute
dérive** (`npm run openapi:gen && git diff --exit-code`). Conséquence : **aucune évolution d'API ne peut
atterrir sur `main` sans que le contrat soit mis à jour dans le même commit** — le design et le code ne
peuvent pas diverger silencieusement. La version du contrat (`API_CONTRACT_VERSION = 1.0.0`) est
**découplée** de la version de release pour que les tags SemVer de routine ne déclenchent pas de faux drift ;
on la bump **seulement** sur un vrai changement de contrat.

## Versioning (étape 6) — choix assumé

Pas de préfixe `/v1` : consommateur **first-party version-locké** (le frontend, même repo, même artefact) +
contrat OpenAPI partagé → des versions parallèles n'apporteraient rien ([ADR-025](./adr/000-index.md#adr-025)).
`setGlobalPrefix('api')` garde la porte ouverte à `/api/v2` en une ligne. **Trigger de révision :** un
consommateur tiers devant évoluer indépendamment.

## Politique de dépréciation / retrait (étape 7)

La fin de vie d'un endpoint suit **3 phases** — jamais une suppression brutale :

1. **Déprécié (annoncé).** On pose `@Deprecated({ since, sunset, successor, policy })` sur le handler. Effet
   immédiat, **sans rien casser** :
   - l'opération est marquée **`deprecated: true`** dans l'OpenAPI → barrée dans Swagger UI + tracée par le
     drift-check ;
   - chaque réponse porte les **headers RFC 8594** : `Deprecation` (date de dépréciation), `Sunset` (date de
     retrait prévue), `Link; rel="successor-version"` (le remplaçant) + `Link; rel="deprecation"` (cette page).
   - l'endpoint **continue de répondre normalement** pendant toute la fenêtre.
2. **Fenêtre de transition.** Au moins **6 mois** par défaut (`since` → `sunset`) pour laisser les
   consommateurs migrer vers le successeur. Un consommateur voit le `Sunset` arriver **au niveau transport**,
   sans lire la doc.
3. **Retrait.** À la date `sunset`, l'endpoint peut être supprimé (→ `410 Gone` ou 404). Le retrait est un
   changement de contrat → il **bump `API_CONTRACT_VERSION`** et passe par la même PR gated + drift-check.

### Mécanisme (réutilisable, ~40 lignes, 0 nouvelle dépendance)

- **`src/common/deprecation.decorator.ts`** — `@Deprecated(meta)` = `applyDecorators(SetMetadata, ApiOperation({deprecated:true}))`. Les dates sont des **constantes committées**, jamais calculées au runtime.
- **`src/common/deprecation.interceptor.ts`** — un `APP_INTERCEPTOR` global qui lit la métadonnée via
  `Reflector` et pose les headers. Coût nul sur les endpoints non dépréciés (simple lookup reflector).

### Exemple travaillé — `GET /access/matrix`

Vue cartésienne **non bornée** (tous les utilisateurs × tous les accès) qui ne passe pas à l'échelle. Elle
est **dépréciée** au profit des vues par-entité, bornées : `GET /access/users/:matricule` (un utilisateur)
et `GET /access/applications/:id` (une application).

```http
GET /api/access/matrix        → 200 OK   (fonctionne encore, jusqu'au 2027-06-30)
Deprecation: Fri, 12 Dec 2026 00:00:00 GMT
Sunset: Wed, 30 Jun 2027 00:00:00 GMT
Link: </api/access/users/:matricule>; rel="successor-version",
      <https://andrelair-platform.github.io/ktayl-iam/docs/02-architecture/api-lifecycle>; rel="deprecation"
```

Couvert par un test **L4** (`test/e2e/api-functional.e2e-spec.ts`) : l'endpoint répond **200** ET porte les
headers `Deprecation`/`Sunset`/`Link`, alors qu'un endpoint vivant (`GET /applications`) n'en porte aucun.

## Synthèse

| Étape | Verdict |
|---|---|
| Plan · Design · Test · Déploiement · Sécurité | ✅ outillé |
| Évolution / versioning | ⚖️ SemVer + OpenAPI + drift-check ; URL-versioning différé et justifié |
| Dépréciation / retrait | ✅ politique 3-phases + signalisation RFC 8594 + exemple testé ([ADR-027](./adr/000-index.md#adr-027)) |
