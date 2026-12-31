# Changelog

## [0.1.22](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.21...ktayl-iam-v0.1.22) (2026-12-31)


### Features

* **supply-chain:** SLSA build provenance + verify-before-deploy ([#212](https://github.com/KanmegneTabouguie/ktayl-iam/issues/212)) ([1ba1558](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1ba1558f33546cc5be36c2032baf62499b1a3027))

## [0.1.21](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.20...ktayl-iam-v0.1.21) (2026-12-29)


### Features

* **catalog:** role access level read|write (ADR-029) — first-class, filterable, code-encoded ([#178](https://github.com/KanmegneTabouguie/ktayl-iam/issues/178)) ([cf2943f](https://github.com/KanmegneTabouguie/ktayl-iam/commit/cf2943fa79a2f07d38b036d7a1faea71604e4a77))
* **frontend:** proxy /api → backend via next.config rewrite (Vercel-ready) + deploy guide ([#188](https://github.com/KanmegneTabouguie/ktayl-iam/issues/188)) ([0a661fb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/0a661fb08e358e180c758c69e51ebc56bcd7a6aa))
* **frontend:** unify console design system — shared ErrorState/EmptyState + token-clean landing ([#199](https://github.com/KanmegneTabouguie/ktayl-iam/issues/199)) ([b18ddbb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/b18ddbb9af21660945679c8e5fcabceff0635658))
* **iam:** DirectoryProvider port + Authentik adapter — IdP anti-corruption boundary (ADR-030) ([#206](https://github.com/KanmegneTabouguie/ktayl-iam/issues/206)) ([4a5d714](https://github.com/KanmegneTabouguie/ktayl-iam/commit/4a5d71475299abb0a543f180e466566c3dcaa956))


### Bug Fixes

* **auth:** OIDC scope duplicate-openid (login 500) + graceful error-callback ([#191](https://github.com/KanmegneTabouguie/ktayl-iam/issues/191)) ([6a701ad](https://github.com/KanmegneTabouguie/ktayl-iam/commit/6a701ad237a35d98f34a75adaf0ab83adf103922))
* **authz:** ak-shell onboarding must set provider grant_types (authorization_code) ([#192](https://github.com/KanmegneTabouguie/ktayl-iam/issues/192)) ([79d87bb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/79d87bb1d75250a929c8171c3c38a5336540b564))
* **deploy:** file-provider route (drop inert Traefik labels) + clean NATS disable ([#176](https://github.com/KanmegneTabouguie/ktayl-iam/issues/176)) ([da02397](https://github.com/KanmegneTabouguie/ktayl-iam/commit/da0239706ad0af685fdba8812bcb8a7b470f2839))
* **deploy:** IdentitiesOnly+BatchMode so ssh uses only the deploy key ([#205](https://github.com/KanmegneTabouguie/ktayl-iam/issues/205)) ([28dacee](https://github.com/KanmegneTabouguie/ktayl-iam/commit/28dacee1a5f58113270b1bdf24af54491ad68215))
* **deploy:** OIDC callback on the frontend (Vercel) origin via KTAYL_IAM_OIDC_CALLBACK_URL ([#189](https://github.com/KanmegneTabouguie/ktayl-iam/issues/189)) ([3b4bc35](https://github.com/KanmegneTabouguie/ktayl-iam/commit/3b4bc353a9ceb250719932192b6ce589e04ef5e8))
* **deploy:** reach the box via Cloudflare Access SSH (not public SSH) ([#203](https://github.com/KanmegneTabouguie/ktayl-iam/issues/203)) ([152bd57](https://github.com/KanmegneTabouguie/ktayl-iam/commit/152bd57f0630ff9e62dd266a223194cc3671509c))
* **deploy:** use the single-level CI SSH host (retrieva-deploy.kanmegne.com) ([#204](https://github.com/KanmegneTabouguie/ktayl-iam/issues/204)) ([cc2b295](https://github.com/KanmegneTabouguie/ktayl-iam/commit/cc2b295118d3dfb474e6106880ccbf6a4dd1a3a2))
* **vercel:** scope builds to frontend/ + skip docs-only PRs ([#197](https://github.com/KanmegneTabouguie/ktayl-iam/issues/197)) ([5bc023b](https://github.com/KanmegneTabouguie/ktayl-iam/commit/5bc023be03785ea6a1291245f0a3e4bb915d2243))

## [0.1.20](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.19...ktayl-iam-v0.1.20) (2026-12-13)


### Features

* **deploy:** ak-shell OIDC onboarding script + go-live-ready STATUS/JOURNAL (Contabo) ([#174](https://github.com/KanmegneTabouguie/ktayl-iam/issues/174)) ([62aaf4a](https://github.com/KanmegneTabouguie/ktayl-iam/commit/62aaf4a0fd48ff4324f26b07a296c4d4000b4d06))

## [0.1.19](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.18...ktayl-iam-v0.1.19) (2026-12-13)


### Features

* **deploy:** own independent prod deploy to the Contabo box (shared-infra tenant) ([#172](https://github.com/KanmegneTabouguie/ktayl-iam/issues/172)) ([04d4c3b](https://github.com/KanmegneTabouguie/ktayl-iam/commit/04d4c3b6718dd7fde981a317454c19625eff87ee))

## [0.1.18](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.17...ktayl-iam-v0.1.18) (2026-12-13)


### Features

* **hr:** migrate HR source of truth ERPNext -&gt; Odoo (JSON-RPC) — ADR-028 ([#168](https://github.com/KanmegneTabouguie/ktayl-iam/issues/168)) ([94aa5fb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/94aa5fb8e3a4526a3ccb991fbd5e1d1b67e49dfb))
* **observability:** application Prometheus metrics at /api/metrics (OBS-1) ([#164](https://github.com/KanmegneTabouguie/ktayl-iam/issues/164)) ([bf52999](https://github.com/KanmegneTabouguie/ktayl-iam/commit/bf5299902bb55f3e6d8717744975b6abab8b80f2))

## [0.1.17](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.16...ktayl-iam-v0.1.17) (2026-12-12)


### Features

* **observability:** OpenTelemetry distributed tracing (OTLP → platform collector) ([#162](https://github.com/KanmegneTabouguie/ktayl-iam/issues/162)) ([bf4b3d4](https://github.com/KanmegneTabouguie/ktayl-iam/commit/bf4b3d46792a58bcb45f19c0f7f4bcd239dc4433))
* **security:** harden output headers — X-Frame-Options DENY + CSP default-src none ([#160](https://github.com/KanmegneTabouguie/ktayl-iam/issues/160)) ([e268935](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e2689355142cc42d9a9ffee0fad87d20069e7e0a))

## [0.1.16](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.15...ktayl-iam-v0.1.16) (2026-12-12)


### Features

* **config:** reject boot on a weak HMAC signing key (&lt;32 chars) + JWT-hardening doc ([#156](https://github.com/KanmegneTabouguie/ktayl-iam/issues/156)) ([9c7a731](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9c7a7318c3ba9d59fb6481bbaa218b9b8dcbc758))

## [0.1.15](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.14...ktayl-iam-v0.1.15) (2026-12-12)


### Features

* **api:** API lifecycle — endpoint deprecation policy + RFC 8594 Sunset/Deprecation headers ([#152](https://github.com/KanmegneTabouguie/ktayl-iam/issues/152)) ([7250b8d](https://github.com/KanmegneTabouguie/ktayl-iam/commit/7250b8dd97ffbad56a1a836fc78701c25f4baf39))

## [0.1.14](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.13...ktayl-iam-v0.1.14) (2026-12-12)


### Features

* **frontend:** expose role code + scope — create scoped roles in /admin, search & request by code in /me/request ([#150](https://github.com/KanmegneTabouguie/ktayl-iam/issues/150)) ([da25d4c](https://github.com/KanmegneTabouguie/ktayl-iam/commit/da25d4ca23e2de8dbeb9d936714662d477a2bd1e))

## [0.1.13](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.12...ktayl-iam-v0.1.13) (2026-12-12)


### Features

* **catalog:** multi-country role nomenclature — unique business code + scope, search & request by code ([#147](https://github.com/KanmegneTabouguie/ktayl-iam/issues/147)) ([b06bee9](https://github.com/KanmegneTabouguie/ktayl-iam/commit/b06bee9aebbc01043931f641bf0b9d6cbef82c76))

## [0.1.12](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.11...ktayl-iam-v0.1.12) (2026-12-12)


### Features

* **iam:** API robustness — rate limiting + standardized error body + REST design doc ([#140](https://github.com/KanmegneTabouguie/ktayl-iam/issues/140)) ([1d6d631](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1d6d6310967316ca774c1cbb95063ec270104dfa))

## [0.1.11](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.10...ktayl-iam-v0.1.11) (2026-12-12)


### Features

* **iam:** paginate the unbounded audit list (bounded envelope + nav links) + ADR-024 REST maturity ([#138](https://github.com/KanmegneTabouguie/ktayl-iam/issues/138)) ([797b691](https://github.com/KanmegneTabouguie/ktayl-iam/commit/797b69106ccba445a83c5f26f94a99380f173aae))

## [0.1.10](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.9...ktayl-iam-v0.1.10) (2026-12-12)


### Bug Fixes

* **iam:** decouple the OpenAPI contract version from the release version (fix CI drift) ([#136](https://github.com/KanmegneTabouguie/ktayl-iam/issues/136)) ([ae2bcc1](https://github.com/KanmegneTabouguie/ktayl-iam/commit/ae2bcc192043fc8787b4086243f390ab26878c2a))

## [0.1.9](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.8...ktayl-iam-v0.1.9) (2026-12-12)


### Features

* **iam:** generate + commit the OpenAPI contract (SA artefact [#8](https://github.com/KanmegneTabouguie/ktayl-iam/issues/8)) + Swagger UI ([#131](https://github.com/KanmegneTabouguie/ktayl-iam/issues/131)) ([e923c5a](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e923c5aab6f1e776f9585e6e2475bc2b952ff107))

## [0.1.8](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.7...ktayl-iam-v0.1.8) (2026-12-12)


### Features

* **iam:** IGA-09 Workload / AI-Agent Identity Authorization — scoped client-credentials (S061-S065) ([#118](https://github.com/KanmegneTabouguie/ktayl-iam/issues/118)) ([ca7cad8](https://github.com/KanmegneTabouguie/ktayl-iam/commit/ca7cad885c8cd9c4ad7202971dd163a2d48079f7))

## [0.1.7](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.6...ktayl-iam-v0.1.7) (2026-12-12)


### Features

* **iam:** IGA-04 SCIM Provisioning to Business Apps — outbound SCIM 2.0 (S055-S060) ([#116](https://github.com/KanmegneTabouguie/ktayl-iam/issues/116)) ([96ea7c7](https://github.com/KanmegneTabouguie/ktayl-iam/commit/96ea7c7278b6c8d42ef35ef6789eade128a9e4a0))

## [0.1.6](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.5...ktayl-iam-v0.1.6) (2026-12-11)


### Features

* **iam:** IGA-03 Access Recertification — automatic annual review (S050-S054) ([#114](https://github.com/KanmegneTabouguie/ktayl-iam/issues/114)) ([9b529cd](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9b529cd990e958ae360ffe9cb021e8df0295bc8a))

## [0.1.5](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.4...ktayl-iam-v0.1.5) (2026-12-11)


### Features

* **iam:** admin UI to approve/deny pending SoD exceptions (ADR-021) ([#112](https://github.com/KanmegneTabouguie/ktayl-iam/issues/112)) ([a444dcb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/a444dcb934447d43822f5c347926d0d328920955))
* **iam:** surface SoD-blocked state + exception request/resume inline in the requests UI ([#110](https://github.com/KanmegneTabouguie/ktayl-iam/issues/110)) ([8ce6c8e](https://github.com/KanmegneTabouguie/ktayl-iam/commit/8ce6c8e15965346f6c1df77778176b3912f816cb))

## [0.1.4](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.3...ktayl-iam-v0.1.4) (2026-12-11)


### Features

* **iam:** IGA-05 SoD — expiry, violation scan, evidence report + admin UI (S047-S049) ([#108](https://github.com/KanmegneTabouguie/ktayl-iam/issues/108)) ([9033ac0](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9033ac0d5c9292e449e712c6e7226635cf053504))

## [0.1.3](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.2...ktayl-iam-v0.1.3) (2026-12-11)


### Features

* **iam:** IGA-05 Segregation of Duties — enforcement vertical (S044–S046) ([#105](https://github.com/KanmegneTabouguie/ktayl-iam/issues/105)) ([14964de](https://github.com/KanmegneTabouguie/ktayl-iam/commit/14964de62c2a3f45605b1ca158b814b9208e9660))

## [0.1.2](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.1...ktayl-iam-v0.1.2) (2026-12-11)


### Features

* **iam:** IGA-08 Conditional Access / risk-based authentication (S038–S043) ([#102](https://github.com/KanmegneTabouguie/ktayl-iam/issues/102)) ([2ebb06f](https://github.com/KanmegneTabouguie/ktayl-iam/commit/2ebb06fae6cc70be1e6262d97c22fc3ffea32f7b))

## [0.1.1](https://github.com/KanmegneTabouguie/ktayl-iam/compare/ktayl-iam-v0.1.0...ktayl-iam-v0.1.1) (2026-12-10)


### Features

* **catalog:** seed platform-engineering tools as governed apps+roles ([#77](https://github.com/KanmegneTabouguie/ktayl-iam/issues/77)) ([af616fe](https://github.com/KanmegneTabouguie/ktayl-iam/commit/af616fea0533d5bcc40b3e9b9392d80da06d09fc))
* **ci:** schema-ERD drift-check (TypeORM migrations → tbls) ([#71](https://github.com/KanmegneTabouguie/ktayl-iam/issues/71)) ([ec019fd](https://github.com/KanmegneTabouguie/ktayl-iam/commit/ec019fdec64a0f63047b46748743f90d170252cc))
* **frontend:** branded ktayl Access Governance landing page ([#22](https://github.com/KanmegneTabouguie/ktayl-iam/issues/22)) ([585ae01](https://github.com/KanmegneTabouguie/ktayl-iam/commit/585ae014b3ec347907b095941b917b573e9a5998))
* **iam-ui:** IGA-07 S030 — external collaborators admin UI (Phase 4) ([#111](https://github.com/KanmegneTabouguie/ktayl-iam/issues/111)) ([467a00f](https://github.com/KanmegneTabouguie/ktayl-iam/commit/467a00f69000fe8fa56bcad72caca3a049d7c7f7))
* **iam-ui:** Phase 1 — service-accounts lifecycle console (shadcn) ([#95](https://github.com/KanmegneTabouguie/ktayl-iam/issues/95)) ([678e278](https://github.com/KanmegneTabouguie/ktayl-iam/commit/678e278e3d1801980c9789f682cc713e8ee84784))
* **iam-ui:** Phase 2 — employee self-service (dashboard + request/track/approve) ([#96](https://github.com/KanmegneTabouguie/ktayl-iam/issues/96)) ([e41c911](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e41c911c76190ba1acc3a3dc8b184d37bb8154a0))
* **iam-ui:** Phase 3 — admin surfaces (requests, catalog, audit) ([#97](https://github.com/KanmegneTabouguie/ktayl-iam/issues/97)) ([1f39c17](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1f39c17ac2c5382217c3e54deb47b5003493a451))
* **iam-ui:** Phase 5 — axe a11y gate (RGAA) + contrast/keyboard polish ([#98](https://github.com/KanmegneTabouguie/ktayl-iam/issues/98)) ([bfbc4c6](https://github.com/KanmegneTabouguie/ktayl-iam/commit/bfbc4c608e04f91576050d0cc8cc57415412989e))
* **iam:** register ktayl-core (Insurance LOB) app + functional roles in the access catalog ([#78](https://github.com/KanmegneTabouguie/ktayl-iam/issues/78)) ([6872373](https://github.com/KanmegneTabouguie/ktayl-iam/commit/6872373c4d74ab9ae6e87de54e2e49a7f8377d5a))
* **iam:** S001 — Authentik OIDC (admin-only) + Postgres + health ([#19](https://github.com/KanmegneTabouguie/ktayl-iam/issues/19)) ([a114511](https://github.com/KanmegneTabouguie/ktayl-iam/commit/a114511a47f51a4c22765672182bacee62479e1c))
* **iam:** S001 scaffold — NestJS + Next.js monorepo + Docker + CI ([#18](https://github.com/KanmegneTabouguie/ktayl-iam/issues/18)) ([fdf45de](https://github.com/KanmegneTabouguie/ktayl-iam/commit/fdf45de50bd493f273dec59b590a36b70ded5dec))
* **iam:** S002 — application/role catalog (source of truth) ([#38](https://github.com/KanmegneTabouguie/ktayl-iam/issues/38)) ([40a86c5](https://github.com/KanmegneTabouguie/ktayl-iam/commit/40a86c5631ce616a693075f1e6ba0d95c99365ec))
* **iam:** S003 — directory (Authentik) + manager resolution (ERPNext HR) ([#41](https://github.com/KanmegneTabouguie/ktayl-iam/issues/41)) ([870adc8](https://github.com/KanmegneTabouguie/ktayl-iam/commit/870adc81196a4eae71e0b31fc794f7a3537652bd))
* **iam:** v1 build kickoff — sync stories S001-S007 to board [#17](https://github.com/KanmegneTabouguie/ktayl-iam/issues/17) + AGENTS.md ([#10](https://github.com/KanmegneTabouguie/ktayl-iam/issues/10)) ([e639490](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e639490d912dc5d332632f27f1055405980a4ed7))
* **iga v2:** multi-user login (S008) + role-based authorization (S009) ([#62](https://github.com/KanmegneTabouguie/ktayl-iam/issues/62)) ([5e03c80](https://github.com/KanmegneTabouguie/ktayl-iam/commit/5e03c805f4feea8cf95a2e641687b464be9b2ea5))
* **iga v2:** role-aware requester hub (S010) + approvals inbox (S011) ([#64](https://github.com/KanmegneTabouguie/ktayl-iam/issues/64)) ([152c2de](https://github.com/KanmegneTabouguie/ktayl-iam/commit/152c2de70544e44c87ee1e325c8ae24de5c384dd))
* **iga:** ADR-012 — supplier_ref → hr_worker_ref + onboarded event (Steps 2+3) ([#117](https://github.com/KanmegneTabouguie/ktayl-iam/issues/117)) ([7a059b5](https://github.com/KanmegneTabouguie/ktayl-iam/commit/7a059b501a32db50eb463db13e328339080b3c41))
* **iga:** ADR-013 — n8n webhook trigger + service-key writeback (Step 4 IAM side) ([#118](https://github.com/KanmegneTabouguie/ktayl-iam/issues/118)) ([4b6448f](https://github.com/KanmegneTabouguie/ktayl-iam/commit/4b6448fc2ffbb288ce2ade09764275eb067f812a))
* **iga:** ADR-013b — stamp iamCallbackBaseUrl on the onboarded event (dev/prod routing) ([#120](https://github.com/KanmegneTabouguie/ktayl-iam/issues/120)) ([9f67197](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9f6719788ddc416b01fd18143cca128dbd255394))
* **iga:** ADR-014 — mirror engagement + fixed-term contract-end access-expiry ([#124](https://github.com/KanmegneTabouguie/ktayl-iam/issues/124)) ([fc03222](https://github.com/KanmegneTabouguie/ktayl-iam/commit/fc03222d6bd7744ccfb8f0f8526867ee845ae958))
* **iga:** ADR-015 — workplace birthright + company mailbox for external collaborators ([#126](https://github.com/KanmegneTabouguie/ktayl-iam/issues/126)) ([f6c3670](https://github.com/KanmegneTabouguie/ktayl-iam/commit/f6c367019685920bdb5b65b369dff6556e6725d8))
* **iga:** ADR-016 — mailbox=Authentik email under LDAP + Authentik recovery flow ([#129](https://github.com/KanmegneTabouguie/ktayl-iam/issues/129)) ([a196c10](https://github.com/KanmegneTabouguie/ktayl-iam/commit/a196c10b5204b156e1e514cd94af81aefc3f5bbe))
* **iga:** ADR-017 — self-service My Access + batch access-requests with a trackable instance ([#133](https://github.com/KanmegneTabouguie/ktayl-iam/issues/133)) ([8505af8](https://github.com/KanmegneTabouguie/ktayl-iam/commit/8505af817865b06f410d76efffb260d30497561e))
* **iga:** dual-approval workflow + Authentik sync + who-has-what/audit (S004-S006) ([#44](https://github.com/KanmegneTabouguie/ktayl-iam/issues/44)) ([1aa3a59](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1aa3a59de7c8a1b7a3c64b3ec10c6cb1878c1401))
* **iga:** email notifications on access requests via Resend ([#63](https://github.com/KanmegneTabouguie/ktayl-iam/issues/63), [#64](https://github.com/KanmegneTabouguie/ktayl-iam/issues/64)) ([#78](https://github.com/KanmegneTabouguie/ktayl-iam/issues/78)) ([4dfeb5e](https://github.com/KanmegneTabouguie/ktayl-iam/commit/4dfeb5e199f909d32530412b0c1d53f963bc6b0d))
* **iga:** external-collaborator company (freelance-aware) + manager relabel ([#114](https://github.com/KanmegneTabouguie/ktayl-iam/issues/114)) ([d07ab54](https://github.com/KanmegneTabouguie/ktayl-iam/commit/d07ab54ae04c3c1e48ac13282e11df1cb88d0a61))
* **iga:** governed service-account request + dual-approval (IGA-06 S022) ([#88](https://github.com/KanmegneTabouguie/ktayl-iam/issues/88)) ([91709b0](https://github.com/KanmegneTabouguie/ktayl-iam/commit/91709b08515ab1ea19f52e04a9292cc97693c7c8))
* **iga:** IGA-07 governance gate (ADR-009) + S025 external-collaborator entity ([#107](https://github.com/KanmegneTabouguie/ktayl-iam/issues/107)) ([17d1b70](https://github.com/KanmegneTabouguie/ktayl-iam/commit/17d1b706b246d4fedcd52ea59f8c978a1c8b7c59))
* **iga:** IGA-07 pay-link (ADR-010) — collaborator → finance Supplier ref ([#115](https://github.com/KanmegneTabouguie/ktayl-iam/issues/115)) ([88a06ba](https://github.com/KanmegneTabouguie/ktayl-iam/commit/88a06baaf2c536f1ebd728e0c01052b3ba78d15f))
* **iga:** IGA-07 S026 — external-collaborator request + Sponsor+Security four-eyes ([#108](https://github.com/KanmegneTabouguie/ktayl-iam/issues/108)) ([7d25b21](https://github.com/KanmegneTabouguie/ktayl-iam/commit/7d25b21a902d4fd1b6400196579768f7c3fcd159))
* **iga:** IGA-07 S027 — provision approved collaborators to Authentik (scoped + invite) ([#109](https://github.com/KanmegneTabouguie/ktayl-iam/issues/109)) ([9b5d6d3](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9b5d6d3f3e48467f6510acd43907e58fd5f5808b))
* **iga:** IGA-07 S028 (expiry+renewal) + S029 (sponsor-Leaver sentinel) ([#110](https://github.com/KanmegneTabouguie/ktayl-iam/issues/110)) ([c935175](https://github.com/KanmegneTabouguie/ktayl-iam/commit/c93517573e584b653c57f3a15cbd4b7b3dba6559))
* **iga:** PIM activation — bounded JIT window (IGA-07/S032, ADR-018) ([#82](https://github.com/KanmegneTabouguie/ktayl-iam/issues/82)) ([42897a7](https://github.com/KanmegneTabouguie/ktayl-iam/commit/42897a7fc24f01877395a0cad9b846fcfc8e25c9))
* **iga:** PIM audit + who-has-what evidence (IGA-07/S037, ADR-018) ([#87](https://github.com/KanmegneTabouguie/ktayl-iam/issues/87)) ([1f1ff83](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1f1ff834c18b2419e57c197d8c129635cd980760))
* **iga:** PIM auto-expiry — scheduled sweep + early deactivation (IGA-07/S034, ADR-018) ([#83](https://github.com/KanmegneTabouguie/ktayl-iam/issues/83)) ([49bdd41](https://github.com/KanmegneTabouguie/ktayl-iam/commit/49bdd41ce08a3e0261e33be83a59312809dde8cb))
* **iga:** PIM foundation — privileged/JIT role flags + eligibility (IGA-07/S031, ADR-018) ([#81](https://github.com/KanmegneTabouguie/ktayl-iam/issues/81)) ([3bae1f0](https://github.com/KanmegneTabouguie/ktayl-iam/commit/3bae1f05c2df92f9638ca0325a6139ef8f8b806e))
* **iga:** PIM gated activation — approval + step-up MFA gate (IGA-07/S033, ADR-018) ([#84](https://github.com/KanmegneTabouguie/ktayl-iam/issues/84)) ([f9217b9](https://github.com/KanmegneTabouguie/ktayl-iam/commit/f9217b92a4e9b91acd0b6becaca75246bc54f98f))
* **iga:** PIM JIT drift detection (IGA-07/S035, ADR-018) ([#85](https://github.com/KanmegneTabouguie/ktayl-iam/issues/85)) ([feb27bf](https://github.com/KanmegneTabouguie/ktayl-iam/commit/feb27bfcac64d6b64cc5a59bc432891ff89bf364))
* **iga:** PIM self-service UI — activate / windows / deactivate (IGA-07/S036, ADR-018) ([#86](https://github.com/KanmegneTabouguie/ktayl-iam/issues/86)) ([e221efe](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e221efe8d77f128d5ad95697c592acb1626701f4))
* **iga:** provision approved service accounts to Authentik + Vault (IGA-06 S023) ([#89](https://github.com/KanmegneTabouguie/ktayl-iam/issues/89)) ([6e5572e](https://github.com/KanmegneTabouguie/ktayl-iam/commit/6e5572ec4053d314dd8dbacb209a7dde16f7e03e))
* **iga:** service-account entity + migration (IGA-06 S021) ([#87](https://github.com/KanmegneTabouguie/ktayl-iam/issues/87)) ([7e61924](https://github.com/KanmegneTabouguie/ktayl-iam/commit/7e619249cd7c0ae8985abc4b682f64332c45a120))
* **iga:** service-account recertification + admin UI (IGA-06 S024) ([#90](https://github.com/KanmegneTabouguie/ktayl-iam/issues/90)) ([8e19d70](https://github.com/KanmegneTabouguie/ktayl-iam/commit/8e19d704ffa69d54845ffdb52c8bcbfd71a8157e))
* **iga:** sign the onboarded event with JSON.stringify (n8n-verifiable HMAC, ADR-013b) ([#121](https://github.com/KanmegneTabouguie/ktayl-iam/issues/121)) ([2465f07](https://github.com/KanmegneTabouguie/ktayl-iam/commit/2465f07f3fbb0106b6bd02772b38d74e388dd7db))
* ktayl-iam product bootstrap ([9fa6f08](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9fa6f08a9c9c3140fbee75a16ebf6615d6ed8fe1))
* **lifecycle:** archive Stalwart mailbox on leaver revocation (S017) ([#69](https://github.com/KanmegneTabouguie/ktayl-iam/issues/69)) ([a7c17b4](https://github.com/KanmegneTabouguie/ktayl-iam/commit/a7c17b492cdd5175ca7a722fe40a83619aef2e69))
* **lifecycle:** HR Joiner handler — NATS consumer → mailbox + Authentik user + birthright group + identity (S015/S016) ([#66](https://github.com/KanmegneTabouguie/ktayl-iam/issues/66)) ([d212df5](https://github.com/KanmegneTabouguie/ktayl-iam/commit/d212df52c376df93564a2c20c20bbd2c3bc71404))
* **lifecycle:** joiner sets the employee's initial Authentik password (one credential) ([#74](https://github.com/KanmegneTabouguie/ktayl-iam/issues/74)) ([818939a](https://github.com/KanmegneTabouguie/ktayl-iam/commit/818939afdae618efa5c8d1edca870a4c6cd90346))
* **lifecycle:** S017 Leaver — scheduled auto-revocation of ALL access (default + business) ([#68](https://github.com/KanmegneTabouguie/ktayl-iam/issues/68)) ([9fd06f1](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9fd06f18a05de3446303ad95aee4aaeac61e2ab1))
* **lifecycle:** shared default initial mailbox password (MVP, env-driven) ([#73](https://github.com/KanmegneTabouguie/ktayl-iam/issues/73)) ([9ac9f03](https://github.com/KanmegneTabouguie/ktayl-iam/commit/9ac9f03c58e3862f06e69feda138458f212c2152))


### Bug Fixes

* **auth:** backend trusts minicloud CA (fixes 'unable to verify the first certificate') ([#27](https://github.com/KanmegneTabouguie/ktayl-iam/issues/27)) ([d40b150](https://github.com/KanmegneTabouguie/ktayl-iam/commit/d40b15039e4492cdd1116cdc67d33728e92021e1))
* **auth:** establish the passport session on OIDC callback (super.logIn) ([#93](https://github.com/KanmegneTabouguie/ktayl-iam/issues/93)) ([c97cad4](https://github.com/KanmegneTabouguie/ktayl-iam/commit/c97cad49afbb0d78c0568969ce05d3ce884176fe))
* **auth:** read groups from the ID-token claims (passport verify arity 6) ([#34](https://github.com/KanmegneTabouguie/ktayl-iam/issues/34)) ([cc89629](https://github.com/KanmegneTabouguie/ktayl-iam/commit/cc8962907268fc0443e3a9646751ea2e6a7b2c5b))
* **auth:** robust group extraction across passport-openidconnect args + diag log ([#25](https://github.com/KanmegneTabouguie/ktayl-iam/issues/25)) ([4cd9395](https://github.com/KanmegneTabouguie/ktayl-iam/commit/4cd9395c0f8e8350c18fc0e43d78fbdb7d9ce92f))
* **auth:** trust proxy → secure session cookie survives ingress (fixes 401 before validate) ([#26](https://github.com/KanmegneTabouguie/ktayl-iam/issues/26)) ([19b54eb](https://github.com/KanmegneTabouguie/ktayl-iam/commit/19b54ebbe2721155291468811938e3c3b7729ee8))
* **auth:** use passport verify callbackArity 5 to receive the id_token (groups) ([#35](https://github.com/KanmegneTabouguie/ktayl-iam/issues/35)) ([d0c78fe](https://github.com/KanmegneTabouguie/ktayl-iam/commit/d0c78fe720ccca492295d7b30076908a385eb4c7))
* **backend:** --legacy-peer-deps on npm prune (consistent with npm ci; @eslint/js ERESOLVE) ([62dbc66](https://github.com/KanmegneTabouguie/ktayl-iam/commit/62dbc6654dc43052ecab4786e852d491443d4075))
* **backend:** chmod 0644 the baked CA so the non-root node user can read it ([#30](https://github.com/KanmegneTabouguie/ktayl-iam/issues/30)) ([b2291c3](https://github.com/KanmegneTabouguie/ktayl-iam/commit/b2291c3256d2f1fb99ff9b6461f4c3e0dbace1bd))
* **ci:** assert staged CA is multi-line; org secret re-set to real PEM ([#32](https://github.com/KanmegneTabouguie/ktayl-iam/issues/32)) ([0d44b88](https://github.com/KanmegneTabouguie/ktayl-iam/commit/0d44b888c2383fb5adbd744e00d256895cdf4c0c))
* **ci:** cache-bust the CA layer per build (secret content isn't in the cache key) ([#33](https://github.com/KanmegneTabouguie/ktayl-iam/issues/33)) ([0c8e00d](https://github.com/KanmegneTabouguie/ktayl-iam/commit/0c8e00d52a6197525c65e006735d8a7877c30a20))
* **ci:** docs-only PRs can satisfy the required CI Success check ([#86](https://github.com/KanmegneTabouguie/ktayl-iam/issues/86)) ([bd8af2e](https://github.com/KanmegneTabouguie/ktayl-iam/commit/bd8af2eaeb17622405af3332f1d78673877fdffe))
* **ci:** frontend Dockerfile npm ci --legacy-peer-deps ([#113](https://github.com/KanmegneTabouguie/ktayl-iam/issues/113)) ([5f6b2b7](https://github.com/KanmegneTabouguie/ktayl-iam/commit/5f6b2b7195f12995585ae9c344d4950afb07db48))
* **ci:** inject minicloud CA via BuildKit secret, not build-arg ([#29](https://github.com/KanmegneTabouguie/ktayl-iam/issues/29)) ([e0dc0c5](https://github.com/KanmegneTabouguie/ktayl-iam/commit/e0dc0c59b66c44ce41fd87ecc27729e37412a913))
* **ci:** pass CA to BuildKit via secret-files, not secrets ([#31](https://github.com/KanmegneTabouguie/ktayl-iam/issues/31)) ([56aa6f2](https://github.com/KanmegneTabouguie/ktayl-iam/commit/56aa6f2f871dee95157f7e10a477f229d0c5fb04))
* **frontend:** landing page says 'Platform Admins' (the real admin group, not ktayl-admin) ([#24](https://github.com/KanmegneTabouguie/ktayl-iam/issues/24)) ([1429b54](https://github.com/KanmegneTabouguie/ktayl-iam/commit/1429b54e592cdcb491226363cf82fc8ac22425a2))
* **iam:** drop base-image npm from runtime → clears Trivy CRITICAL (node-tar CVE-2026-59873) ([#21](https://github.com/KanmegneTabouguie/ktayl-iam/issues/21)) ([388ad08](https://github.com/KanmegneTabouguie/ktayl-iam/commit/388ad08d2f225a8a4ec12245f0ebc73f4a966946))
* **iam:** postgres-backed session store (12-factor [#6](https://github.com/KanmegneTabouguie/ktayl-iam/issues/6)) ([#72](https://github.com/KanmegneTabouguie/ktayl-iam/issues/72)) ([c6f0f06](https://github.com/KanmegneTabouguie/ktayl-iam/commit/c6f0f064c170e08855c6cdcadeb251b7bc16db08))
* **iam:** wrap entity relations in Relation&lt;T&gt; (ESM circular-import TDZ) ([#40](https://github.com/KanmegneTabouguie/ktayl-iam/issues/40)) ([b35e85d](https://github.com/KanmegneTabouguie/ktayl-iam/commit/b35e85d253ca0670ddeb68787ce9a91c7af265c9))
* **iga:** Nest-12 schedule ([@12](https://github.com/12)) + next 16.3.8 (clears Trivy CRITICAL gate) ([#45](https://github.com/KanmegneTabouguie/ktayl-iam/issues/45)) ([7bc9594](https://github.com/KanmegneTabouguie/ktayl-iam/commit/7bc95942039e6ad8c9090155e97724820da6fa78))
* **security:** bump Next.js 16.3.8 → 16.4.6 (2 CRITICAL RCEs) ([#91](https://github.com/KanmegneTabouguie/ktayl-iam/issues/91)) ([54aceca](https://github.com/KanmegneTabouguie/ktayl-iam/commit/54aceca3ece1bc79f6e29d02eb345cd95f992f70))

## Changelog

All notable changes to **ktayl-iam** are documented here.

This file is maintained automatically by [release-please](https://github.com/googleapis/release-please)
from the Conventional Commits history.
