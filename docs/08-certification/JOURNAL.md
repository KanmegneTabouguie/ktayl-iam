---
sidebar_position: 6
title: JOURNAL de session
---

# JOURNAL de session (certification)

> Journal **append-only** : une entrée par session de travail. Format : *date · ce qui a été fait ·
> décisions clés · prochaine étape*. Complète le [STATUS](./STATUS.md) (lire les deux à la reprise).

---

## 2026-12-08 — Mise en place + Bloc 2 (éliminatoires)

**Fait :**
- **Cadre certification posé** : ktayl-IAM est le projet support RNCP39583 (les 3 docs officiels lus :
  grille, règlement spécial, référentiel). 4 blocs : 2 oraux (1, 3) + 2 écrits (2, 4).
- **Site de doc Docusaurus** monté + docs restructurées en catégories ; section `docs/08-certification/`.
- **GitHub Project #1** créé + lié au repo ; **11 issues Bloc 2** `[CERT-B2-xx]` (#8–#18) + 6 issues
  produit (#1–#6) sur le board.
- **Bloc 2 — 4 compétences éliminatoires produites + mergées :**
  - C2.2.1 Conception/prototype (#9) — avec **5 captures réelles** (login SSO Authentik réel via
    shared-infra : DB `ktayl_iam` + app OIDC `ktayl-iam` + user `demo.admin`).
  - C2.2.2 Tests + couverture (#10) — vitest, **lignes 69,95 %**.
  - C2.2.3 OWASP Top 10 (#11) + Accessibilité RGAA (#12).
  - C2.3.1 Cahier de recettes (#14).
- **Système de continuité** mis en place : ce JOURNAL + [STATUS](./STATUS.md) + pointeur dans le README.

**Décisions clés :**
- Captures de l'app réelle **plutôt que** wireframe Figma (la grille veut un *prototype fonctionnel*).
- GAP/Kargo **ne s'appliquent plus** à ktayl-iam (migration souveraine Gitea) — CI = GitHub Actions
  (lint+build+test+axe) ; image = GitLab CI → registre Gitea.
- `backend/.env` + le rewrite `next.config` de dev = **locaux, non committés**. `AGENTS.md` = **local-only**.
- Incident résolu : un **run Deploy Docs zombie** (coincé en *queued*) bloquait ; fix = annuler + re-dispatcher
  (ce n'était **pas** un flag de compte). Pacer les opérations GitHub (règle anti-rafale).

**Suite (même session) :** `#8` CI/CD protocol produit (C2.1.1 + C2.1.2) — pipeline réel documenté
(GitHub Actions ci.yml · GitLab CI → Gitea · critères qualité). 1ᵉʳ non-éliminatoire du Bloc 2.

**Suite (même session) :** `#13` versioning (release-please + CHANGELOG câblés) · `#15` plan de correction
des bogues (process + exemples réels) · `#16` manuels (déploiement/utilisation/MàJ) — tous produits. Le Bloc 2
a tous ses livrables de contenu (#8–#16) ; reste l'**assemblage du dossier #17**.

**#17 Assemblage + polish du dossier (fait).** Dossier Word généré (`certificationdoc/Dossier-Bloc2-ktayl-iam.docx`,
script `/tmp/build_dossier_bloc2.py`) et **professionnalisé** : page de garde encadrée, **sommaire cliquable**,
tables stylées (en-tête vert), typographie (titres + filet), **0 emoji / 0 « § » / 0 em-dash / 0 jargon
interne / 0 renvoi au site** → **100 % autonome** pour le jury. Enrichi de **preuves réelles** (rapport de
couverture, CI verte), des **3 diagrammes rendus en images** (dont l'**architecture refaite en C4 avec
légende**), de la **table des patterns d'architecture**, et du **code source rendu proéminent** (dépôt +
arborescence, Annexe A). **Bloc 2 TERMINÉ.**

**Prochaine étape :** démarrer le **Bloc 4 — MCO** (écrit 20 p, réutilise CI/CD + audit + supervision +
roadmap) ou le **Bloc 1 — Cadrer** (oral). Reco : Bloc 4.

---

## Session — Bloc 4 (MCO) produit de bout en bout

**Issues créées** (board #1 + repo) : epic **#35** + 8 stories **#27→#34**, cadencées (anti-rafale).

**7 livrables produits** dans `docs/08-certification/bloc-4/` : `dependances` (#27, C4.1.1) ·
`supervision` (#28, C4.1.2 ⛔) · `consignation-anomalies` (#29, C4.2.1 ⛔) · `traitement-anomalie`
(#30, C4.2.2) · `recommandations` (#31, C4.3.1) · `journal-versions` (#32, C4.3.2 ⛔) · `support-client`
(#33, C4.3.3). Chaque livrable = process + preuve ancrée sur l'existant + table de couverture de la grille.

**Artefact réel ajouté :** `.github/dependabot.yml` (3 écosystèmes, hebdomadaire) → rend C4.1.1 factuel.
La supervision (C4.1.2) s'appuie sur la **sonde `/health` réelle** (`@nestjs/terminus`, ping DB, `@Public`).
Le journal (C4.3.2) réutilise release-please + l'historique conventionnel réel (feat/fix → PR).

**#34 Assemblage du dossier (fait).** `certificationdoc/Dossier-Bloc4-ktayl-iam.docx` généré
(`/tmp/build_dossier_bloc4.py`, même chaîne que le Bloc 2) : page de garde encadrée, sommaire cliquable,
10 sections + annexes (artefacts + matrice de traçabilité), tables stylées, pagination, **4 schémas mermaid
rendus en PNG** (Kroki). **100 % autonome** (0 emoji / 0 em-dash / 0 jargon / 0 renvoi au site). Les 3
éliminatoires (C4.1.2, C4.2.1, C4.3.2) couvertes. **Bloc 4 TERMINÉ.** Build Docusaurus vert.

**Prochaine étape :** les deux blocs **oraux** restants — **Bloc 1 (Cadrer)** et **Bloc 3 (Coordonner &
piloter)** : chacun = un support de présentation + une répétition (45'), Bloc 3 ajoute une **démo live**.
*(Rappel candidat : vérifier ≤ 20 p dans Word + export PDF pour le dépôt.)*

---

## Session — Bloc 1 (Cadrer) : artefacts + script + dossier (deck en pause)

**Référentiel officiel relu** (17 p) : Bloc 1 = **ORAL 45'** (30' présentation + 15' échange), 11
compétences, **5 éliminatoires** (C1.1.1, C1.2.2, C1.3.2, C1.4.1, C1.6).

**Issues créées** : epic **#62** + 12 stories **#50→#61**, cadencées (anti-rafale), ajoutées au board.

**11 artefacts de cadrage produits** dans `docs/08-certification/bloc-1/` : parties-prenantes (#50) ·
analyse-demande (#51) · opportunites-menaces/SWOT (#52) · audit-existant (#53) · risques (#54) · veille
(#55) · etude-comparative (#56) · cdcf-charge (#57) · budget (#58) · architecture (#59) · preconisation
(#60). Chacun ancré sur le code/les docs réels (brief, PRD, threat-model, NFR, ADR-006) + table de
couverture de la grille. **Script oral** (`script-oral.md`, #61) : 14 diapos minutées + banque de
questions + checklist de répétition.

**Correction archi (retour propriétaire)** : le diagramme C4 réutilisé du Bloc 2 sous-représentait
**ERPNext HR** et **n8n**. → **C4 rebâti** (graphviz) montrant ERPNext HR comme **SoR RH** (matricule,
manager pour le four-eyes, engagement/dates via événements JML), **n8n** comme seam bidirectionnel
(émission `onboarded` + création worker non-payroll + writeback) et **Resend** (notifications, cible).
n8n + Resend ajoutés à la cartographie des parties prenantes.

**Dossier de cadrage** : `certificationdoc/Dossier-Bloc1-ktayl-iam.docx` (même chaîne que Bloc 2/4 : page
de garde, sommaire cliquable, 14 sections + annexes, 6 schémas rendus — 5 mermaid Kroki + le C4
graphviz). Support écrit de l'oral (pas de limite de pages, Bloc 1 étant oral). Build Docusaurus vert.

**Mail / notifications (retour propriétaire)** : constat vérifié dans le code — le workflow de double
approbation est **« pull »** (l'approbateur regarde `/me/approvals`), **aucune notification mail**
n'est envoyée ; le **suivi demandeur** (état par leg + stepper + batch ADR-017) **existe** déjà.
Directive : **pas de Stalwart** (Stalwart = provisioning de boîte), on réutilise le mail de shared-infra
= **Resend** (sortant) + Cloudflare Email Routing (entrant). Issues créées : **#63** (MailerService
Resend, env-gated) + **#64** (notifier manager + role owner à l'assignation, demandeur à la clôture).

**Deck PowerPoint : EN PAUSE** (choix propriétaire) → à assembler quand tous les artefacts + le
développement seront finis, avec **captures vidéo Playwright** des workflows (Authentik + Postgres up ;
backend 3100/frontend à relancer ; navigateurs Playwright + ffmpeg déjà en cache → `recordVideo` possible
via script node, le MCP ne faisant que des captures).

**Prochaine étape :** Bloc 3 (Coordonner & piloter) — oral + démo live ; ou, quand le dev avance, le deck
Bloc 1 + les vidéos.

---

## Session — Bloc 3 (Coordonner & piloter) : artefacts + script + dossier (deck en pause)

**Référentiel relu** (p. 11-14) : Bloc 3 = **ORAL 45' + DÉMO LIVE**, 7 compétences, **3 éliminatoires**
(C3.1, C3.2.1, C3.4.2). Matière de pilotage **réelle** : les 4 sprints (`docs/05-delivery/`, v1→v4) + la
**rétrospective v3** (deltas D-A→D-D, 98 tests, promo prod).

**Issues créées** : epic **#76** + 8 stories **#68→#75**, cadencées, board.

**7 artefacts produits** dans `docs/08-certification/bloc-3/` : planification (#68, méthodo BMAD + gantt
4 sprints + RACI 15 rôles + handicap) · pilotage-suivi (#69, GitHub Project + delivered-vs-planned +
preuves) · arbitrage (#70, **NATS vs webhook** avec logigramme + ADR) · management-equipe (#71, 4 styles +
analyse critique + outils collab) · competences-plan (#72, grille + formations) · comptes-rendus (#73,
rétrospectives = CR + points de validation) · **demonstration** (#74, script de la démo four-eyes de bout
en bout, vocabulaire client, clôture→validation). **Script oral** (#75) : 45' (20' présentation + 10' démo
+ 15' échange) + banque de questions.

**Cadrage honnête** : projet **solo** → le candidat **incarne les 15 rôles** techniques (RACI) ; 2 parties
prenantes réelles (commanditaire, RSSI). Posture assumée et défendable.

**Dossier de pilotage** : `certificationdoc/Dossier-Bloc3-ktayl-iam.docx` (même chaîne, 11 sections +
annexes + 2 schémas : gantt + logigramme). **Deck PPTX en pause** (choix proprio). Build Docusaurus vert.

**Nav** : bloc-3 position 4, bloc-4 bumpé à 5 → ordre STATUS → overview → Bloc 1 → 2 → **3** → 4 → JOURNAL.

**Les 4 blocs ont désormais leur contenu produit.** Reste (hors certification-contenu) : les **2 decks**
PowerPoint (Blocs 1 & 3, en pause) + **captures vidéo Playwright** + **répétitions orales** (+ démo live
Bloc 3) ; et le **dev** des notifications mail (#63/#64).

---

## 2026-12-12 — Dev terminé (9/9 épics IGA) + backlog + éco-conception consolidée

**Fait :**
- **IGA-03 Recertification** finalisée (S054 UI reviewer `/me/reviews`) → PR **#114** mergée → release
  **v0.1.6**. La boucle annuelle automatique est live (scheduler → certify/revoke → auto-révocation).
- **IGA-04 SCIM provisioning** (sortant, S055–S060) construit de bout en bout → PR **#116** → release
  **v0.1.7**. ktayl-iam est le **client SCIM 2.0** : fan-out joiner (create) / leaver (deactivate)
  membership-driven, fail-safe, réconciliation planifiée. **Client vérifié end-to-end contre un mock SCIM
  2.0 réel**.
- **IGA-09 Workload / AI-agent authz** (S061–S065) construit → PR **#118** → release **v0.1.8**. Scopes
  least-privilege + token court via **client-credentials émis par ktayl-iam** (HS256 + scrypt, **0 nouvelle
  dép**), guard `@RequireScope` + deny/audit, UI admin. **QA gate live passé** (in-scope 200 / out-of-scope
  403 / tampered 401 + piste d'audit).
- **PRs Dependabot** #99/#100/#101 mergées (espacées, anti-rafale).
- **Backlog GitHub Project #1 mis à jour** : les 6 issues-épics IGA (#1 IGA-03, #2 IGA-05, #3 IGA-07,
  #4 IGA-08, #5 IGA-04, #6 IGA-09) passées **Done + fermées**, chacune **cross-référencée à sa/ses PR(s)**
  via un commentaire de clôture (lien a posteriori sur des PRs déjà mergées).
- **Vérification compétence « RSE logicielle »** (crainte d'un éliminatoire) : ce **n'est pas** une
  compétence autonome du référentiel, mais un **axe transverse** adossé à **C1.3.2 ⛔** (étude comparative),
  **C1.6 ⛔** (préconisation) et **C2.2.3 ⛔** (accessibilité RGAA) — **tout est couvert**. Argumentaire
  éclaté **consolidé** dans `bloc-1/eco-conception.md` (2 volets éco-conception + social, **4 métriques de
  sobriété chiffrables**, exclusion assumée des SaaS ESG/CSRD) → PR **#120** ; référencé depuis
  l'étude comparative, le script oral (Q&A « démarche RSE ») et le **STATUS.md** → PR **#121**.

**Décisions clés :**
- **ktayl-iam émet lui-même** le token workload (client-credentials, HS256+scrypt via `crypto` natif) —
  il possède la politique → émetteur naturel, **démontrable offline** (Authentik/cluster down). Authentik
  comme émetteur reste l'option de prod documentée (ADR-020).
- SCIM : ktayl-iam est le **client** (pas Authentik orchestré) → logique/état/preuve dans le cerveau IGA,
  testable offline (ADR-023).
- **Pas de nouvelle dépendance** pour IGA-09 (crypto natif) — discipline "no new stack".
- Anti-rafale respecté sur toute la session (merges espacés, 1 action délibérée à la fois).

**Prochaine étape :** le **dev des 9 épics IGA est COMPLET** → ce qui débloque les livrables restants
(hors contenu écrit) : **decks PowerPoint Bloc 1 & 3** + **captures vidéo Playwright** des workflows
(request→approval, PIM, SoD, recert, SCIM, agent-authz) + **répétitions orales** (+ démo live Bloc 3). Le
**MFA go-live** (IGA-08, runbook S040) reste volontairement différé à l'activation finale. Notifications
mail #63/#64 déjà livrées.

---

## 2026-12-12 (suite) — Durcissement qualité : pyramide de tests complète, contrat OpenAPI, robustesse REST, docs d'architecture, nomenclature de rôles multi-pays

**Fait :**
- **Pyramide de tests complétée (milieu + haut), tout en CI.** Au-delà des L0/L1 : **L2 intégration**
  (`@testcontainers/postgresql` — vrai Postgres + vraies migrations), **L3 contrat** (supertest + ajv
  contre l'OpenAPI committé), **L4 e2e/fonctionnel** (parcours four-eyes + CRUD + contrats d'erreur). Un
  job CI dédié `Backend — L2 + L3 + L4 (real Postgres)` les exécute. Leçon du standard « unit-only =
  anti-pattern » appliquée : chaque frontière mockée est désormais adossée à un test contrat/intégration.
- **Documentation d'API OpenAPI/Swagger.** `@nestjs/swagger` + plugin CLI → spec générée
  (`backend/api/openapi.json`, **committée + drift-check CI** via `git diff --exit-code`), servie en
  Swagger UI (`/api/docs`). Version du contrat **découplée** de la version de release
  (`API_CONTRACT_VERSION=1.0.0`) pour éviter un drift à chaque tag.
- **Robustesse REST (revue bonnes pratiques).** Honnêtement identifié les écarts, puis : **pagination**
  sur les grandes listes (`src/common/pagination.ts`, liens self/next/prev), **rate limiting**
  (`@nestjs/throttler` — 120/min, 30/min sur `/oauth/token`), **format d'erreur standardisé**
  (`{error:{code,message,details}}` via un filtre global). **HATEOAS** et **versioning URL**
  *délibérément non implémentés* (consommateur unique = frontend first-party, version-locké via le contrat
  OpenAPI) → justifiés, pas des oublis. Tracé en **ADR-024** (maturité REST / HATEOAS) + **ADR-025**
  (rate-limit / erreurs / versioning).
- **Docs d'architecture (SA artefact) écrites** : `02-architecture/authentication.md`, `authorization.md`,
  `role-lifecycle.md`, `enforcement-and-pim.md`, `rest-api-design.md` — méthodes d'authentification, modèle
  d'autorisation, cycle de vie d'un rôle, enforcement & PIM, design d'API.
- **Nomenclature de rôles orientée multi-pays (ADR-026)** → PR **#147** → release **v0.1.13**. Chaque rôle
  reçoit un **`code` métier unique** `ktayl-<scope>-<app>-<role>` + une colonne **`scope`**
  (`global` | pays ISO-3166 | BU) : la même plateforme IAM sert plusieurs pays en **distinguant le pays du
  rôle** (`ktayl-fr-core-underwriter` vs `ktayl-de-core-underwriter`, sans collision). Recherche
  `GET /roles?q=&app=&scope=` + **demande par id OU code** (`POST /requests` résout `roleCode`→UUID, 400 si
  aucun / 404 si inconnu). Le groupe Authentik d'enforcement (`authentikGroupRef`) est **laissé intact**
  (clé de gouvernance posée par-dessus, pas un renommage) ; les rôles existants sont **backfillés** d'un
  code `global` conforme par la migration `RoleCode`.

**Décisions clés :**
- **Trois identifiants, trois usages** : `id` (UUID, unique global, machine) · `code` (unique global,
  lisible, multi-pays) · `name` (unique **par app** seulement, ambigu seul). On demande par `id` ou `code`,
  jamais par `name` nu.
- Le **pays est un facteur (`scope`)**, pas une partie du nom du rôle → extension internationale sans
  refonte du modèle.
- Contrat OpenAPI à version figée (1.0.0) séparée de la version de release → plus de faux drift CI.
- HATEOAS/versioning non faits mais **argumentés** (revisit trigger = un consommateur tiers/partenaire).

**État tests (après la session) :** unit **358** · L2/L3/L4 verts sur Postgres réel (migration `RoleCode`
validée) · `openapi.json` régénéré (endpoint `/roles` + DTO) drift-check propre · lint propre.

**Prochaine étape :** optionnel — exposer la recherche + la demande-par-code côté frontend (`/admin`,
`/me/request`). Côté certification, inchangé : decks PowerPoint (Blocs 1 & 3) + captures vidéo Playwright +
répétitions orales (+ démo live Bloc 3).

---

## 2026-12-12 (suite 2) — Nomenclature de rôles exposée au frontend + gestion du cycle de vie d'API

**Fait :**
- **Nomenclature multi-pays exposée dans la console** → PR **#150** → release **v0.1.14**. `/admin` : le
  dialogue de création de rôle gagne un champ **Scope** (`global` | pays ISO-3166 / BU) et le tableau affiche
  les colonnes **Code** + **Scope**. `/me/request` : nouveau panneau **« find a role by code / name »**
  (`GET /roles?q=&scope=`, toutes apps, filtrable par pays) ; une demande mono-rôle choisie via la recherche
  est déposée **par `roleCode`** (ADR-026), les choix via dropdown restent en `roleId`. Composants
  `RoleSearch`/`RoleHitRow` extraits pour respecter le plancher de complexité clean-code.
- **Revue « API Lifecycle Management »** : audit honnête des 7 étapes (plan/design/test/déploiement/sécurité/
  évolution/retrait). **6 couvertes**, **1 écart réel** = retrait/dépréciation (0 `deprecated` dans l'OpenAPI,
  0 header `Deprecation`/`Sunset`, aucune politique).
- **Écart comblé** → PR **#152** → release **v0.1.15**. Décorateur réutilisable **`@Deprecated()`** (marque
  l'opération `deprecated` dans l'OpenAPI + interceptor global qui pose les **headers RFC 8594**
  `Deprecation`/`Sunset`/`Link`), politique **3-phases** (déprécié → fenêtre ≥ 6 mois → retrait), exemple
  travaillé `GET /access/matrix` (vue cartésienne non bornée) déprécié vers les vues par-entité. Test **L4**
  (200 + headers présents ; absents sur un endpoint vivant). Page **`api-lifecycle.md`** (les 7 étapes mappées
  à l'outillage réel) + **ADR-027**.

**Décisions clés :**
- Le **drift-check OpenAPI committé** devient le garde-fou du cycle de vie : aucune évolution ni dépréciation
  ni retrait d'API ne peut atterrir sur `main` sans mise à jour du contrat dans le même commit.
- Dépréciation **proportionnée au contexte** : consommateur unique first-party → pas de versioning parallèle
  (sur-ingénierie, ADR-025), mais une politique documentée + signalisation RFC 8594 démontrable (~40 lignes,
  0 nouvelle dépendance) — exactement ce qu'un jury attend.
- Frontend : la recherche pioche dans `GET /roles` (ouvert à tout utilisateur authentifié, read-only), pas
  dans un endpoint admin → self-service cohérent.

**État (après la session) :** 3 releases — **v0.1.13** (nomenclature backend) · **v0.1.14** (exposition
frontend) · **v0.1.15** (cycle de vie d'API). Les **7 étapes du cycle de vie d'API sont désormais toutes
outillées**. Tests : unit 358 · L2/L3/L4 verts.

**Prochaine étape :** plus de dev en attente côté nomenclature/API. Certification inchangée : decks
PowerPoint (Blocs 1 & 3) + captures vidéo Playwright + répétitions orales (+ démo live Bloc 3).

---

## 2026-12-12 (suite 3) — Durcissement sécurité : revues auth/JWT + réseau/OAuth (16 bonnes pratiques)

**Fait :**
- **Revue durcissement authentification / JWT (7 exigences)** → audit honnête : 6 déjà respectées,
  **1 écart** (clé de signature non validée). Comblé → PR **#156** → release **v0.1.16**. `validateEnv`
  **refuse de booter** si `WORKLOAD_TOKEN_SIGNING_KEY` / `HR_LIFECYCLE_SIGNING_KEY` est renseignée mais
  **< 32 car.** (~256 bits HMAC-SHA256) ; blank reste autorisé (fail-closed). Tests unitaires
  (blank/32/faible) ; harness d'intégration rallongé à ≥ 32. Points forts confirmés : **algo imposé backend**
  (HMAC-SHA256 jamais pris du header → immunisé `alg:none`), **TTL 300 s**, payload `sub/scope/iat/exp`
  (0 secret, 0 PII). Mapping des 7 pratiques documenté dans `authentication.md`.
- **Revue durcissement réseau / OAuth (9 exigences)** → audit honnête : 8 déjà respectées (plusieurs
  **correctement déléguées** — TLS/ciphers à ingress-nginx, `redirect_uri` à Authentik), **1 écart**
  (safelist des API privées). Comblé → PR **#158**. Ajout de `integration/network/` : **NetworkPolicy
  ingress default-deny + allowlist** (ingress-nginx / n8n / intra-ns) = l'équivalent **L3/L4** d'un safelist
  d'IP, en défense en profondeur par-dessus les guards service-key/admin/scope. Confirmé au passage :
  **authorization code flow** (pas d'implicit), **`state`+`nonce` OIDC** (SessionStateStore), HSTS (helmet),
  0 directory listing, scopes par défaut + validés par endpoint. Mapping des 9 pratiques dans
  `authentication.md`.

**Décisions clés :**
- Le **garde-fou longueur-de-clé mord au boot** (il a fait échouer le harness d'intégration à 29 car. →
  rallongé) : un secret faible ne peut plus passer silencieusement.
- **#5 réseau** : « identité = périmètre » (BYOD/zero-trust) → un IP-safelist in-app serait la mauvaise
  couche ; la bonne réponse k8s est une NetworkPolicy. **Note (2026-12-13) :** la cible réelle est le stack
  **shared-infra (Docker Compose, VPS)**, pas k8s → la NetworkPolicy est **k8s-only / N-A** ici ; l'isolation
  se fait par réseaux Docker + Traefik + firewall ufw/DOCKER-USER + Cloudflare Access (ni minicloud-gitops ni
  Gitea). L'artefact reste prêt si retour k8s.
- Délégations assumées (TLS→ingress, redirect_uri→Authentik) documentées comme **bonnes couches**, pas des
  manques — posture défendable à l'oral.

**État (après la session) :** auth/JWT **7/7** · réseau/OAuth **9/9**. Releases cumulées de la session :
v0.1.13 → v0.1.16. Tests : unit 361 · L2/L3/L4 verts.

**Prochaine étape :** plus d'écart de durcissement ouvert. Certification inchangée : decks PowerPoint
(Blocs 1 & 3) + captures vidéo Playwright + répétitions orales (+ démo live Bloc 3).

---

## 2026-12-12 (suite 4) — Durcissement sorties/monitoring + observabilité OTEL

**Fait :**
- **Revue sécurité des sorties + monitoring (17 bonnes pratiques)** → audit honnête. In-app renforcé → PR
  **#160** : `helmet` durci au-delà des défauts (module partagé `security-headers.ts` utilisé par `main.ts`
  **et** le harness) — **`X-Frame-Options: DENY`** + CSP **`default-src 'none'`** (allowances minimales pour
  Swagger UI), nosniff + suppression `X-Powered-By` déjà en place. Test **L4** vérifiant
  nosniff/DENY/CSP/JSON/absence de `X-Powered-By`. Confirmés : tous les endpoints derrière l'auth
  (default-deny ; chaque `@Public` = login/health ou guard alternatif), **UUID partout**, 0 log sensible,
  debug off en prod. Délégués plateforme : stack non-exécutable (seccomp), logs centralisés (Loki),
  alertes (Alertmanager), IDS/IPS (Cilium/Hubble). Mapping 17 items dans `authentication.md`.
- **OpenTelemetry — tracing distribué** (l'app n'avait **aucun** OTEL) → PR **#162**. Auto-instrumentation
  (HTTP/Nest, Postgres `pg`/TypeORM, appels sortants → Authentik/ERPNext/n8n) + **exporter OTLP** vers le
  collector plateforme (Tempo). Builder pur `src/otel.ts` (testé unité) + `src/instrumentation.ts` chargé
  via `node --import` avant l'app (start:prod + Dockerfile). **Fail-closed/no-op** si
  `OTEL_EXPORTER_OTLP_ENDPOINT` vide (app identique en dev/test). Doc `observability.md` + NFR **OBS-2** +
  `.env.example`.

**Décisions clés :**
- Le module `security-headers.ts` est **partagé main.ts + harness** → les headers sont *testés* comme en
  prod (pas seulement configurés).
- CSP `default-src 'none'` : les réponses API sont du JSON (CSP sans effet sur elles) ; les allowances
  existent uniquement pour le rendu de Swagger UI — posture deny-by-default assumée.
- OTEL **no-op par défaut** (même discipline que NATS) : livré prêt, activé en renseignant l'endpoint
  collector côté **gitops** — aucun changement applicatif pour l'allumer (honnête : je ne connais pas le
  DNS du collector in-cluster, laissé en env à câbler).

**État (après la session) :** sorties/monitoring **in-app complet** (délégations plateforme documentées) ·
**OTEL en place** (OBS-2). Releases cumulées : v0.1.13 → **v0.1.17**. Tests : unit · L2/L3/L4 verts.

**Prochaine étape :** possible `/metrics` applicatif (`prom-client`, OBS-1) — étape suivante optionnelle.
Certification inchangée : decks PowerPoint (Blocs 1 & 3) + captures vidéo Playwright + répétitions orales.

---

## 2026-12-13 — Correction de la cible de déploiement + migration HR ERPNext→Odoo + métriques `/api/metrics`

**Fait :**
- **Correction majeure de la réalité de déploiement** (je m'étais trompé 2×) : ktayl-iam **n'est ni sur
  minicloud-gitops ni sur Gitea** — c'est un **tenant du stack `shared-infra`** (Docker Compose ; dev Mac +
  **VPS Oracle Always-Free** prod, via Cloudflare Access). Backend télémétrie = **Grafana Cloud** via le
  **collecteur OTel partagé** (`otel-collector:4318`). Docs OTEL/metrics/netpol corrigées :
  **NetworkPolicy = k8s-only → N-A** sur Compose (isolation = réseaux Docker + Traefik + firewall
  ufw/DOCKER-USER + Cloudflare Access).
- **Métriques applicatives `/api/metrics` (OBS-1)** → PR #164 → **v0.1.18**. `prom-client` (histogram +
  counter HTTP, label `handler`=Controller.méthode jamais l'URL → 0 fuite d'id) + interceptor global +
  endpoint `@Public` exclu de l'OpenAPI. Test L4.
- **Migration HR ERPNext → Odoo (ADR-028)** → PR #168 → **v0.1.18**. ERPNext remplacé par **Odoo 17** dans
  shared-infra (source RH JML). `HrClient` résout le manager via **Odoo JSON-RPC** (`common.authenticate` +
  `hr.employee.search_read` sur `parent_id`, clé matricule `identification_id` par défaut) — même interface,
  0 nouvelle dép. Config `ERPNEXT_*`→`ODOO_*`. Workflow n8n → crée un `hr.employee` Odoo (idempotent sur
  `x_iam_collaborator_id`, sans contrat → jamais payroll). README n8n réécrit (ère ERPNext = historique).
- **Passe de nettoyage** : ~25 commentaires `ERPNext` du backend (`external-collaborators/`, `lifecycle/`,
  `directory/`) corrigés sémantiquement en Odoo (sans toucher aux identifiants réels `employment_type` ;
  `HR-EMP-xxxxx`→`odoo-hr-employee-<id>`, `custom_agency_or_firm`→`job_title`, « no Salary Structure »→
  « no contract/payslip »).

**Décisions clés :**
- **Posture de test actée** : la CI **mocke** (ne tape jamais la prod) ; le **vrai Odoo** est validé au
  **go-live sur le VPS** (QA gate L5). Normal — les tests ne tournent pas contre la prod.
- Cible réseau Compose ≠ k8s → la NetworkPolicy livrée reste un artefact **« prêt si retour k8s »**.
- OTEL/metrics : collecteur **déjà présent** dans shared-infra → activation = juste pointer l'env, pas de
  provisioning.

**État :** dev **100 % fait** (9 épics IGA + durcissements + observabilité + Odoo). Releases v0.1.13→**v0.1.18**.
Tests : unit 364 · L2/L3/L4 verts.

**Prochaine étape :** **go-live shared-infra** (câbler ktayl-iam comme tenant : service Compose + Traefik +
env OTEL/Odoo/n8n ; prérequis Odoo : clé API + champ `x_iam_collaborator_id` ; vérifs L5) — quand l'infra
est prête. Puis certification : decks PowerPoint Blocs 1 & 3 + captures vidéo Playwright + répétitions orales.

---

## 2026-12-13 (suite) — Go-live READY : déploiement souverain découplé (Contabo, tenant shared-infra)

**Fait :**
- **Correction cible** : la box n'est **pas Oracle mais Contabo** (la page shared-infra `production.md`
  « Oracle » est périmée ; le compose prod dit « Contabo = amd64 »). ktayl-iam = **tenant** de shared-infra.
- **Prérequis #0 — image ghcr** : la CI GitHub (qui ne buildait aucune image ; GitLab→Gitea retiré) gagne un
  job `backend-image` → `ghcr.io/kanmegnetabouguie/ktayl-iam-backend:<sha>+latest` + cosign keyless.
  **1er build vérifié vert.** `.gitlab-ci.yml` mort supprimé.
- **Découplage des pipelines (ta correction)** : ktayl-iam **déploie lui-même**, sans vivre dans shared-infra.
  - shared-infra : **provider Docker activé** sur le Traefik prod (PR #2) + tunnel **`iam.kanmegne.com`**
    (ingress + DNS, PR #3) — changements génériques, 0 couplage par déploiement.
  - ktayl-iam : `deploy/docker-compose.prod.yml` (backend-only, rejoint `shared-infra-net`, consomme
    postgres/authentik/otel/odoo/nats/n8n par nom, **auto-route par labels Traefik**) + `deploy.yml`
    (SSH indépendant sur la box) + `deploy/.env.prod.example` + **runbook** + script **ak-shell** OIDC.
  - **Frontend sur Vercel** (0 RAM box), backend-only sur la box. Release **v0.1.19**.

**Décisions clés :**
- **Pipelines indépendants** : le déploiement d'un repo n'influence pas celui d'un autre ; ktayl-iam ne
  touche **jamais** shared-infra au déploiement (routes via labels, pas de fichier dans shared-infra).
- **Posture de test** (actée) : CI mocke ; le vrai Odoo/Authentik/NATS est validé au **go-live L5** sur la box.
- La box build en amd64 (Contabo) ; les images custom shared-infra se build sur la box, ktayl-iam vient de ghcr.

**État :** **go-live READY** — tout le code/pipeline est en place + tagué (v0.1.13 → **v0.1.19**). **Pas encore
live** : reste les étapes **box-side** (secrets deploy GitHub · `new-project-db ktayl_iam` · app OIDC Authentik
via le script ak-shell · clé API Odoo + champ `x_iam_collaborator_id` · `terraform apply` tunnel · `.env.prod`
· run deploy + **vérifs L5**). Détail pas-à-pas : `deploy/README.md`.

**Prochaine étape :** exécuter le go-live sur la box (je fournis les commandes ; je ne peux pas SSH d'ici),
vérifier les L5 ensemble. Puis certification : decks Blocs 1 & 3 + captures vidéo Playwright + répétitions.

---

## 2026-12-14 — 🟢 GO-LIVE prod (iam.kanmegne.com) + rôles read/write (ADR-029)

**Fait :**
- **ktayl-iam est LIVE en prod** sur la box **Contabo** (`https://iam.kanmegne.com`), tenant shared-infra.
  Exécuté le go-live de bout en bout (SSH deploy@box, actions additives) :
  - DB `ktayl_iam` (shared Postgres), app **OIDC Authentik `ktayl-iam`** via le script ak-shell (miroir
    provider odoo) + **scope `groups`** ajouté → `isAdmin` débloqué.
  - **clé API Odoo** (user admin, scope rpc) + champ custom **`x_iam_collaborator_id`** sur `hr.employee` ;
    champ matricule confirmé = **`identification_id`**.
  - `.env.prod` rempli (secrets générés + OIDC + Odoo), image ghcr pull, `docker compose up -d`.
  - **Route = file-provider** `traefik/dynamic.prod/ktayl-iam.yml` : le **provider Docker de Traefik v3.5 ne
    négocie pas le daemon durci de la box** (API 1.24 vs min 1.40, DOCKER_API_VERSION ignoré) → bascule
    file-provider (option A→C), pipeline reste découplé. **Tunnel** `iam.kanmegne.com` : `terraform apply`
    ciblé (0 destroy, toutes les routes existantes conservées).
  - **Vérifié live externe :** `/api/auth/login` → **302 Authentik** (client_id/redirect/`state`/scope groups),
    `/api/metrics` → **200**, migrations appliquées (dont `access_level`). Secrets GitHub deploy posés →
    prochaines Releases auto-déploient (SSH).
- **Rôles read/write (ADR-029)** → PR #178 → **v0.1.20**, **déployé + migration appliquée en prod**.
  `accessLevel` (read|write) sur le rôle, code `-r/-w`, filtre `GET /roles?access=`, `/admin` + `/me/request`.

**Décisions clés :**
- Cible = **Contabo** (pas Oracle). Pipeline **découplé** : ktayl-iam build (ghcr) + deploy (SSH) depuis SON
  repo ; shared-infra ne reçoit que la route file (one-time) + le tunnel.
- read/write = **gouvernance** ; l'enforcement reste l'app cible (scopes underwriting, matrice claims) ou le
  RBAC de l'app tierce. Honnête : pour les apps que je ne code pas (n8n), c'est déclaratif.
- NATS **off** (opt-in box) → consumer proprement désactivé (`HR_NATS_URL` vide, single-dash).

**État :** **LIVE**. Releases session v0.1.13 → **v0.1.20**. Reste L5 (données réelles) : login user navigateur,
résolution manager vs Odoo seedé, onboarding n8n→Odoo, `AUTHENTIK_API_TOKEN`, URL Vercel.

**Prochaine étape :** vérifs L5 avec données réelles (ensemble), puis certification (decks + captures vidéo).

---

## 2026-12-15 — Vérifs L5 live + QA adversarial en profondeur (prod iam.kanmegne.com)

**L5 (vérifs contre le vrai service) :**
- **A · Résolution manager vs Odoo réel** 🎯 **PROUVÉ** — seedé 2 `hr.employee` (Alice `identification_id`
  100001 → parent_id Bob 900006) ; le chemin exact du `HrClient` (JSON-RPC clé API, depuis le conteneur
  backend) a résolu **manager = 900006**. Toutes les hypothèses du mock validées contre Odoo 17 (auth clé API,
  `identification_id` = matricule, `parent_id`=`[id,name]`). C'était le gros risque mock-vs-réel → levé.
- **B · Login + admin Authentik** ✅ câblé — app `ktayl-iam` **ouverte** (tout authentifié), **scope `groups`**
  ajouté au provider, **groupe "Platform Admins" créé + `kanmegnea` ajouté** → login navigateur = admin. Clic
  final = humain (OIDC+TOTP).
- **C · Traces OTEL** ✅/⚠️ — backend exporte (`tracing enabled → otel-collector:4318`), le collecteur reçoit ;
  **mais** l'export **collecteur → Grafana Cloud échoue (EOF)** = souci creds/endpoint shared-infra, **tous
  tenants** (hors scope ktayl-iam) → à réparer côté plateforme.
- **D · Onboarding n8n→Odoo** ⏳ — champ `x_iam_collaborator_id` créé (reste reload registry Odoo) ; test
  complet non-drivable headless (il faut provisionner un collaborateur en session admin). À faire au login.

**QA adversarial live (surface atteignable) — AUCUN bug :**
- Auth enforcement : **tous** les endpoints gardés → **401** unauth (applications/roles/access/*/requests/
  sod/service-accounts…), writes → 401, 0 fuite. @Public : health 200 · login 302 · metrics 200.
- En-têtes : CSP `default-src 'none'` · HSTS 1 an · nosniff · **X-Frame-Options DENY** · pas de X-Powered-By.
- Erreurs standardisées `{error:{code,message}}` (401/404) ; **0 × HTTP 500** sur toutes les sondes.
- Rate-limit `/oauth/token` = 30×401 puis **5×429** (cap 30/min appliqué) ; bad creds → 401 invalid_client.
- Robustesse : JSON malformé → 400, OIDC callback sans params → 302 (pas 500), SQLi-ish sur query → 302.
- CORS : ACAO verrouillé sur `FRONTEND_URL` (origin malveillant non reflété).

**TODO config (pas des bugs) :** URL Vercel réelle (`FRONTEND_URL` placeholder) · export Grafana Cloud du
collecteur (plateforme) · warning cosmétique `NODE_EXTRA_CA_CERTS` (CA minicloud absente, inoffensif).
**Limite QA :** surface admin authentifiée non drivable headless (session OIDC) → couverte L0–L4 + login humain.

**État :** LIVE + QA live propre. Reste : login navigateur (confirme admin + D onboarding), URL Vercel,
fix Grafana Cloud (plateforme). Prochaine étape : certification (decks + captures vidéo Playwright).

---

## 2026-12-15 (suite) — Frontend LIVE sur Vercel + chaîne OIDC complète

**Fait :**
- **« Cannot GET / » clarifié** : `iam.kanmegne.com` = backend API seule (tout sous `/api`) ; l'UI = le
  Next.js, pas encore déployé. Déployé le **frontend sur Vercel** → **`https://ktayl-iam.vercel.app`** (UI
  servie, pas de mur Vercel).
- **Architecture frontend↔backend résolue** : `next.config.ts` rewrite serveur **`/api/*` → `iam.kanmegne.com`**
  (env `BACKEND_API_ORIGIN`) → le navigateur reste single-origin sur Vercel et le **cookie de session OIDC se
  pose sur l'origine Vercel**. Déploiement via le CLI `vercel` (projet `ktayl-iam`, compte andreliar), env
  `BACKEND_API_ORIGIN=https://iam.kanmegne.com`.
- **Callback OIDC recâblé sur l'origine Vercel** (sinon cookie sur mauvais domaine) : compose
  `AUTHENTIK_CALLBACK_URL` env-driven (`KTAYL_IAM_OIDC_CALLBACK_URL=…vercel…/api/auth/callback`) + redeploy box
  + ajout du redirect URI au provider Authentik (ak-shell) → `['iam.kanmegne.com/…', 'ktayl-iam.vercel.app/…']`.
- **Vérifié :** `ktayl-iam.vercel.app/` → UI 200 · `/api/health` (via rewrite) → 200 · `/api/auth/login` →
  **302 Authentik** avec `redirect_uri` = l'origine Vercel + **`set-cookie: connect.sid`** sur Vercel.

**Décision clé :** session-cookie + split Vercel/box → le callback OIDC **doit** être sur l'origine frontend
(cookie host-only) ; le rewrite Vercel proxifie `/api` et relaie le Set-Cookie → session sur Vercel.

**État :** **LIVE bout-en-bout** (UI Vercel + API box + OIDC Authentik + session). Reste humain : login
`kanmegnea` + TOTP sur `https://ktayl-iam.vercel.app` → atterrir admin.

---

## 2026-12-18 — ✅ Login admin confirmé (navigateur) — go-live bout-en-bout validé

**Fait :** login humain `kanmegnea` + TOTP sur `https://ktayl-iam.vercel.app` → **authentifié en admin**. La
chaîne complète est validée par un vrai navigateur : UI Vercel → `/api` (rewrite) → backend box → OIDC
Authentik → session → admin (groupe Platform Admins).

**Debug login (3 bugs trouvés + corrigés en prod) :**
1. **Scope `openid` en double** (`openid openid profile email groups`) — `passport-openidconnect` préfixe
   `openid`, donc `AUTHENTIK_SCOPE` ne doit pas le contenir → défaut `profile email groups` (+ env compose).
2. **`grant_types = []` sur le provider OIDC** (la cause racine) — les logs Authentik : *« Invalid grant_type
   for provider: authorization_code » → « otherwise malformed »*. Le script d'onboarding mirrorait flow/clé/
   scopes mais pas `grant_types`. Fix : `['authorization_code','refresh_token']` (copié d'odoo) + script
   `authentik-ktayl-iam.py` rendu reproductible.
3. **Callback d'erreur OIDC → 500** — `OidcAuthGuard` redirige désormais gracieusement vers
   `FRONTEND_URL/?auth_error=…` (+ `AllExceptionsFilter` garde `res.headersSent`).

**Méthode :** trace hop-par-hop de la chaîne de redirection + **logs Authentik** (la vraie raison du rejet) +
diff champ-par-champ du provider vs `odoo` (qui marche) → `grant_types` manquant isolé.

**État :** **LIVE + login admin confirmé.** Reste : dernier L5 (onboarding n8n→Odoo), fix export Grafana
Cloud (plateforme). Puis certification (decks + captures vidéo Playwright des workflows, maintenant possibles
sur la prod réelle).

---

## 2026-12-18 (suite) — L5-D onboarding n8n→Odoo PROUVÉ live (IAM→webhook signé→n8n→Odoo)

**Fait :** chaîne d'onboarding validée **de bout en bout sur la prod**. Un événement `onboarded` **signé
HMAC** (clé `HR_LIFECYCLE_SIGNING_KEY` partagée) → webhook n8n **200** → le Code node vérifie la signature →
**crée l'`hr.employee` Odoo** : `job_title="Prestataire @ Acme"`, champ custom `x_iam_collaborator_id`,
non-payroll (pas de contrat). Vérifié côté Odoo (readback de l'employé créé). Bind-back = endpoint
service-key testé (id synthétique → pas de collaborateur réel à lier ; 200 avec un vrai).

**Câblage shared-infra (PRs #6/#8) + box :**
- n8n : env `$env.*` injectés (HMAC/Odoo/IAM service-key, env-driven depuis `.env`) + **`NODE_FUNCTION_ALLOW_BUILTIN=crypto`** (le Code node fait `require('crypto')`) ; workflow importé (`iamOnboardAdr013`) + activé.
- Odoo **redémarré** pour charger le champ custom `x_iam_collaborator_id` dans le registry (sinon « Invalid field » en JSON-RPC).
- Champ matricule confirmé = `identification_id` ; **manager-resolve** re-prouvé plus tôt.

**Gotchas rencontrés (tous résolus) :**
- `n8n import:workflow` attend un **tableau** (`workflows.map is not a function`) → wrapper `[ {…} ]`.
- La recréation de n8n a cassé la connexion DB (`N8N_DB_PASSWORD` de `.env` ≠ mot de passe du rôle PG) →
  **`ALTER ROLE n8n PASSWORD`** resync (pas de perte de données) → n8n sain.
- Code node sandbox bloque `require('crypto')` → `NODE_FUNCTION_ALLOW_BUILTIN=crypto`.

**Nettoyage :** 4 `hr.employee` de test supprimés d'Odoo (prod propre).

**État :** **L5 complet** (A manager-resolve · B login admin · C OTEL app→collecteur · **D onboarding n8n→Odoo**),
tout prouvé live. Reste : export Grafana Cloud (plateforme) · persister les secrets n8n/HR dans `.env.prod.sops`.
Prochaine étape : certification (decks + captures vidéo Playwright des workflows live).

## 2026-12-18 (suite) — Secrets d'onboarding persistés dans `.env.prod.sops` (shared-infra)

**Fait :** les 3 secrets d'onboarding (`HR_LIFECYCLE_SIGNING_KEY`, `KTAYL_IAM_SERVICE_KEY`,
`KTAYL_IAM_ODOO_API_KEY`), qui n'existaient que dans le `.env` live de la box, sont maintenant **chiffrés
dans `.env.prod.sops`** (shared-infra, PR #9 mergée) — donc un futur `prod-secrets-decrypt` ne les perdra
plus. Fichier chiffré aux **2 destinataires age** (Mac + box) ; round-trip vérifié = **40 clés**.

**Vérifications :** la box a pull le sops à jour ; `shared-n8n` + `ktayl-iam-backend` restent healthy ;
`prod-secrets-decrypt` n'écrase jamais un `.env` existant (donc no-op sur la box, aucune mutation du live).
L'écart .env live 38 vs sops 40 est normal : `GHCR_PULL_TOKEN`/`USER` sont des creds build/login-time
(référencés dans aucun compose), conservés dans le sops mais hors du `.env` runtime.

**Gotcha (résolu) :** sans `SOPS_AGE_KEY_FILE=~/.config/sops/age/keys.txt`, sops déchiffre silencieusement
0 ligne — une 1re tentative a réécrit le sops avec 3 clés seulement ; récupéré via `git checkout`, puis flux
corrigé (export de la clé + backup avant ré-encryptage).

**État :** go-live + câblage + persistance des secrets **terminés**. Prochaine étape : certification.

## 2026-12-19 — Export OTEL -> Grafana Cloud corrige (gzip + cap de batch) : caveat L5-C levee

**Diagnostic (plateforme, shared-infra) :** app->collecteur deja OK (L5-C) ; le saut collecteur->Grafana
Cloud echouait **par intermittence** (~1-2/jour) sur le pipeline **metriques** : `EOF` puis un **HTTP 499**
("client closed request") non-retryable -> `Dropping data, dropped_items ~13.7k`. **Pas** un probleme
d'auth/endpoint (aucun 401). Cause racine : de **gros batches de metriques NON compresses**
(hostmetrics+redis+postgresql+httpcheck+otlp toutes les 30s) depassaient le timeout client a la gateway.

**Correctif (shared-infra PR #11, mergee + deployee) :** sur l'exporter `otlphttp/grafanacloud` -
`compression: gzip` (payload ~10x plus petit -> sous le timeout), `timeout: 30s` explicite,
`retry_on_failure` + un `sending_queue` borne ; sur le processor `batch` - `send_batch_max_size: 8192`
(aucun POST surdimensionne). Auth/endpoint inchanges.

**Deploiement + verif :** config validee dans un conteneur jetable (`otelcol validate`, exit 0, avec le
mount `/hostfs`) **avant** le restart -> pas d'outage ; `docker restart shared-otel-collector` ->
"Everything is ready. Begin running and processing data." ; **~26 min / ~50 cycles de metriques sans
aucun EOF/499/drop** (les exports ne loguent qu'en echec -> silence = succes). Confirmation pleine =
24h sans EOF/499 (cadence des pannes).

**Dette de suivi (non bloquante) :** warnings de depreciation du collecteur (alias `otlphttp`->`otlp_http`,
`hostmetrics`->`host_metrics`, `httpcheck`->`http_check`, processor `batch`->batching exporter-level) -
cosmetiques, a migrer plus tard.

**État :** observabilite **de bout en bout verte** (app->collecteur->Grafana Cloud). Prochaine etape : certification.

## 2026-12-20 — Nettoyage des deux dettes mineures (collecteur + preview Vercel)

**1. Warnings de depreciation du collecteur (shared-infra PR #12) : RESOLU.** Renomme les alias
deprecies (`otlphttp`->`otlp_http`, `hostmetrics`->`host_metrics`, `httpcheck`->`http_check`) et migre le
processor `batch` deprecie vers le **batching au niveau exporter** (`sending_queue.batch`: flush_timeout 5s,
min/max_size 8192 - memes semantiques que le cap precedent, le fix gzip/EOF/499 est preserve). Valide par
`otelcol validate` (exit 0, avec mount `/hostfs` + `.env`) **avant** restart ; apres deploiement :
**0 warning** de depreciation, "Everything is ready", aucune erreur d'export.

**2. Preview Vercel en echec sur les PR docs-only (ktayl-iam PR #197) : RESOLU.** Vraie cause (via les logs
de build) : le projet Vercel avait `rootDirectory=null` -> les builds **git** (preview) tournaient a la
racine du repo et echouaient ("Couldn't find any pages or app directory" - l'app Next est dans
`frontend/src/app`). La prod ne marchait que parce qu'elle etait deployee via **CLI** (upload direct de
`frontend/`). Fix : `rootDirectory` regle sur `frontend` (API) + `frontend/vercel.json` avec un
`ignoreCommand` qui saute le build quand `frontend/` est inchange (PR docs-only). Verifie : la PR #197
touchant `frontend/` a build **vert** ("Deployment has completed") -> le fix de fond fonctionne.
Implication : la prod peut desormais se deployer depuis git (push sur main) en plus du CLI.

**État :** observabilite verte + CI/preview propres. Prochaine etape : certification (decks Blocs 1 & 3 +
captures video Playwright).
