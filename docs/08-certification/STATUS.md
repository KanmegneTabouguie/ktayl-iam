---
sidebar_position: 0
title: "⭐ STATUS — où j'en suis (lire en premier)"
---

# ⭐ STATUS — tableau de bord de la certification

> **À LIRE EN PREMIER à chaque reprise (humain ou agent).** Ce fichier est la **source de vérité** de
> l'avancement. Pour reprendre : lis ce tableau + la dernière entrée du [JOURNAL](./JOURNAL.md), puis le
> [GitHub Project #1](https://github.com/users/KanmegneTabouguie/projects/1). Zéro re-compréhension.
>
> **Discipline (Definition of Done) :** à chaque livrable → ① mettre à jour la ligne ici · ② ajouter une
> ligne au JOURNAL · ③ fermer l'issue GitHub. Les trois restent synchronisés.

**Légende :** ✅ fait · 🟦 en cours / en PR · ⬜ à faire · ⛔ = compétence **éliminatoire** (si une seule
non-acquise → bloc raté).
**Validation :** un bloc est validé si **≥ 50 % des compétences acquises ET aucune éliminatoire manquante**. Certification = 4 blocs validés.

## 🎯 Prochaine étape immédiate
> **Les 4 blocs ont leur contenu produit + le dev est complet** (9/9 épics IGA + notifications mail livrées).
> Blocs **2 et 4 terminés** (dossiers écrits). Blocs **1 et 3** (oraux) : **artefacts + scripts + dossiers
> .docx faits** ; reste, pour chacun, le **deck PowerPoint** (en pause — à assembler avec **captures vidéo
> Playwright** des workflows) et la **répétition orale** (+ la **démo live** pour le Bloc 3).
>
> **Durcissement qualité fait (2026-12-12) :** pyramide de tests **L0→L4** complète en CI (L2 Postgres réel,
> L3 contrat, L4 e2e) · **contrat OpenAPI** committé + Swagger UI + drift-check · **robustesse REST**
> (pagination, rate-limit, erreurs standardisées — ADR-024/025) · **docs d'architecture**
> (authentification, autorisation, cycle de vie rôle, enforcement & PIM, design API) · **nomenclature de
> rôles multi-pays** (`code` + `scope`, recherche/demande par id ou code — ADR-026) exposée aussi au
> **frontend** (`/admin` scope + colonnes code/scope ; `/me/request` recherche + demande par code —
> v0.1.13/v0.1.14) · **gestion du cycle de vie d'API** : les 7 étapes outillées + politique de dépréciation
> 3-phases + headers **RFC 8594** (`Deprecation`/`Sunset`) + exemple testé — ADR-027, `api-lifecycle.md`,
> v0.1.15 · **durcissement sécurité** : revues **auth/JWT 7/7** (clé de signature ≥ 32 car. imposée au boot,
> algo HMAC fixé backend, TTL court, payload minimal — v0.1.16) et **réseau/OAuth 9/9** (throttling, HSTS,
> code-flow, `state`+`nonce`, scopes validés ; API privées protégées par NetworkPolicy default-deny+allowlist
> — `integration/network/`), mapping complet dans `authentication.md` · **sécurité des sorties + monitoring
> (17 pts)** : `X-Frame-Options: DENY` + CSP `default-src 'none'` + nosniff (helmet durci, testé L4), tous
> endpoints derrière l'auth, UUID partout, 0 log sensible — v0.1.17 · **observabilité** : tracing distribué
> **OpenTelemetry** (HTTP → Postgres → Authentik/Odoo/NATS) → OTLP → collecteur shared-infra → Grafana Cloud
> (OBS-2) + **métriques `/api/metrics`** (`prom-client`, OBS-1) — `observability.md`, v0.1.17/v0.1.18 ·
> **HR source = Odoo** (ex-ERPNext) via Odoo JSON-RPC (`HrClient` + workflow n8n) — **ADR-028**, v0.1.18.
>
> **Cible de déploiement (corrigée 2026-12-13) :** ktayl-iam est un **tenant du stack `shared-infra`**
> (Docker Compose ; dev Mac + **VPS Contabo** prod via Cloudflare Access) — **pas** k8s/minicloud-gitops/
> Gitea, **pas** Oracle (la page shared-infra `production.md` qui dit « Oracle » est périmée). La
> `NetworkPolicy` livrée est **k8s-only / N-A** sur Compose (isolation = réseaux Docker + Traefik + firewall
> ufw/DOCKER-USER + Cloudflare Access).
>
> **🟢 LIVE EN PROD — login admin CONFIRMÉ (navigateur, 2026-12-18).** UI `https://ktayl-iam.vercel.app`
> (Vercel) + API `https://iam.kanmegne.com` (Contabo). Chaîne validée bout-en-bout : UI → /api (rewrite) →
> backend → OIDC Authentik → session → admin. (3 bugs login corrigés : scope `openid` dupliqué · provider
> `grant_types=[]` · callback d'erreur 500→redirect gracieux.) Reste : L5 onboarding n8n→Odoo, fix Grafana Cloud.
> Frontend Next.js sur Vercel (rewrite `/api`→backend, cookie de session sur l'origine Vercel) ; callback OIDC
> recâblé sur l'origine Vercel (+ redirect URI Authentik). Vérifié : UI 200 · `/api/auth/login` → 302 Authentik
> + `connect.sid`. Reste humain : login `kanmegnea`+TOTP → admin. (API-only baseline ci-dessous.)
>
> **🟢 Backend LIVE (2026-12-14) — `https://iam.kanmegne.com`** (Contabo, tenant shared-infra). ktayl-iam
> **déploie lui-même** (découplé) : CI **ghcr** `ktayl-iam-backend` (cosign) · `deploy/docker-compose.prod.yml`
> (backend-only sur `shared-infra-net`) · route **file-provider** `iam.kanmegne.com` (le provider Docker de
> Traefik v3.5 ne négocie pas le daemon durci → file-provider) · tunnel Cloudflare (terraform) · `deploy.yml`
> (SSH indépendant) · **frontend Vercel**. **Vérifié live :** `/api/auth/login` → **302 Authentik** (OIDC,
> client/redirect/`state`/scope `groups`), `/api/metrics` → **200**, migrations appliquées (dont `access_level`).
> Posé sur la box : DB `ktayl_iam`, app OIDC Authentik (+ **scope `groups`** → `isAdmin`), **clé API Odoo** +
> champ `x_iam_collaborator_id` (`identification_id` = matricule confirmé). **Reste (L5, données réelles) :**
> login navigateur d'un user (droit groupe sur l'app), résolution manager vs un employé Odoo seedé, onboarding
> n8n→Odoo (NATS off / webhook ; reload registry Odoo pour le champ custom), `AUTHENTIK_API_TOKEN` (writes de
> provisioning), URL Vercel réelle. Runbook : `deploy/README.md`.
>
> **Rôles read/write (ADR-029) — v0.1.20 :** dimension `accessLevel` (read|write) sur chaque rôle, code
> `ktayl-<scope>-<app>-<role>-<r|w>`, filtrable `GET /roles?access=`, exposée `/admin` + `/me/request`.
> Gouvernance ; l'app cible applique (tes apps : underwriting via scopes `policy:read|write`, claims via sa
> matrice d'autorité ; apps tierces = selon leur RBAC).

## Vue d'ensemble

| Bloc | Épreuve | Éliminatoires | Avancement |
|---|---|---|---|
| **1 — Cadrer** | 🎤 Oral 45' + support | 5 → **tous faits** | 🟦 artefacts + script + dossier .docx ✅ ; **deck en pause** |
| **2 — Concevoir & développer** | 📄 Écrit 30 p + code | 4 → **tous faits** | ✅ terminé (dossier #17) |
| **3 — Coordonner & piloter** | 🎤 Oral 45' + démo | 3 → **tous faits** | 🟦 artefacts + script + dossier .docx ✅ ; **deck + démo à répéter** |
| **4 — MCO** | 📄 Écrit 20 p | 3 → **tous faits** | ✅ terminé (dossier #34) |

---

## Bloc 2 — Concevoir & développer 📄

| Compétence | ⛔ | Livrable | Issue | Statut |
|---|:--:|---|---|---|
| C2.1.1 Env. déploiement/test + perf/qualité | | [ci-cd-protocol](./bloc-2/ci-cd-protocol.md) | #8 | ✅ |
| C2.1.2 Intégration continue | | [ci-cd-protocol](./bloc-2/ci-cd-protocol.md) | #8 | ✅ |
| C2.2.1 Prototype (ergonomie, sécurité) | ⛔ | [conception-prototype](./bloc-2/conception-prototype.md) | #9 | ✅ |
| C2.2.2 Tests unitaires | ⛔ | [tests-unitaires](./bloc-2/tests-unitaires.md) — pyramide **L1** 354/82,2 % · **L2** (Postgres réel) · **L3 contrat** (OpenAPI `/api/docs`) · **L4 e2e** (four-eyes de bout en bout), tous en CI | #10 | ✅ |
| C2.2.3 Dev sécurisé (OWASP) | ⛔ | [owasp-top10](./bloc-2/owasp-top10.md) | #11 | ✅ |
| C2.2.3 Accessibilité (RGAA) | ⛔ | [accessibilite-rgaa](./bloc-2/accessibilite-rgaa.md) | #12 | ✅ |
| C2.2.4 Déploiement progressif + historique versions | | [versioning](./bloc-2/versioning.md) | #13 | ✅ |
| C2.3.1 Cahier de recettes | ⛔ | [cahier-de-recettes](./bloc-2/cahier-de-recettes.md) | #14 | ✅ |
| C2.3.2 Plan de correction des bogues | | [plan-correction-bogues](./bloc-2/plan-correction-bogues.md) | #15 | ✅ |
| C2.4.1 Manuels (déploiement/utilisation/MàJ) | | [manuels](./bloc-2/manuels.md) | #16 | ✅ |
| — Assemblage du dossier ≤ 30 p + vérif éliminatoires | | `certificationdoc/Dossier-Bloc2-ktayl-iam.docx` | #17 | ✅ |

**Bloc 2 TERMINÉ — éliminatoires 4/4 ✅ + dossier assemblé** (page de garde encadrée · sommaire · 12 sections · annexes · pagination).
*(⚠ candidat : vérifier ≤ 30 p dans Word + exporter en PDF pour le dépôt.)*

---

## Bloc 1 — Cadrer 🎤

| Compétence | ⛔ | Livrable | Issue | Statut |
|---|:--:|---|---|---|
| C1.1.1 Cartographie des parties prenantes | ⛔ | [parties-prenantes](./bloc-1/parties-prenantes.md) | #50 | ✅ |
| C1.1.2 Analyse de la demande / objectifs / enjeux | | [analyse-demande](./bloc-1/analyse-demande.md) | #51 | ✅ |
| C1.2.1 Cartographie opportunités/menaces (SWOT) | | [opportunites-menaces](./bloc-1/opportunites-menaces.md) | #52 | ✅ |
| C1.2.2 Faisabilité technique + audit de l'existant | ⛔ | [audit-existant](./bloc-1/audit-existant.md) | #53 | ✅ |
| C1.2.3 Cartographie des risques + indicateurs | | [risques](./bloc-1/risques.md) | #54 | ✅ |
| C1.3.1 Veille technique/techno/réglementaire | | [veille](./bloc-1/veille.md) | #55 | ✅ |
| C1.3.2 Étude comparative des solutions techniques | ⛔ | [etude-comparative](./bloc-1/etude-comparative.md) | #56 | ✅ |
| C1.4.1 Évaluation de la charge | ⛔ | [cdcf-charge](./bloc-1/cdcf-charge.md) | #57 | ✅ |
| C1.4.2 Coûts + budget prévisionnel | | [budget](./bloc-1/budget.md) | #58 | ✅ |
| C1.5 Modélisation de l'architecture logicielle | | [architecture](./bloc-1/architecture.md) (C4 enrichi : ERPNext HR + n8n + Resend) | #59 | ✅ |
| C1.6 Préconisation + argumentaire | ⛔ | [preconisation](./bloc-1/preconisation.md) | #60 | ✅ |
| — Éco-conception / numérique responsable (transverse : adosse C1.3.2 ⛔ · C1.6 ⛔ · C1.5 · C1.2.1 + RGAA C2.2.3 ⛔) | | [eco-conception](./bloc-1/eco-conception.md) | — | ✅ |
| — Deck + script oral 30' + répétition | | [script-oral](./bloc-1/script-oral.md) ✅ · deck `.pptx` **en pause** | #61 | 🟦 script fait, deck en attente |
| — Dossier de cadrage (support écrit) | | `certificationdoc/Dossier-Bloc1-ktayl-iam.docx` | — | ✅ |

**Éliminatoires 5/5 ✅** (C1.1.1, C1.2.2, C1.3.2, C1.4.1, C1.6). **RSE logicielle** (éco-conception +
volet social) consolidée dans [eco-conception](./bloc-1/eco-conception.md) — page transverse qui regroupe
la preuve adossée aux compétences éliminatoires C1.3.2 / C1.6 / C2.2.3 (réponse orale nette). **Deck
PowerPoint en pause** (choix propriétaire) → à assembler avec captures **vidéo Playwright** des workflows
quand le dev sera complet.
**Feature manquante repérée** : notification mail aux approbateurs → issues **#63** (MailerService Resend)
+ **#64** (notifier manager/role owner/demandeur) — pas Stalwart, on réutilise **Resend** (shared-infra).

---

## Bloc 3 — Coordonner & piloter 🎤

| Compétence | ⛔ | Livrable | Issue | Statut |
|---|:--:|---|---|---|
| C3.1 Planifier (méthodo + planning + ressources + RACI) | ⛔ | [planification](./bloc-3/planification.md) | #68 | ✅ |
| C3.2.1 Piloter l'avancement (outil + tableaux de bord) | ⛔ | [pilotage-suivi](./bloc-3/pilotage-suivi.md) | #69 | ✅ |
| C3.2.2 Arbitrages | | [arbitrage](./bloc-3/arbitrage.md) (NATS vs webhook + ADR) | #70 | ✅ |
| C3.3.1 Piloter l'équipe (management, handicap, multiculturel) | | [management-equipe](./bloc-3/management-equipe.md) | #71 | ✅ |
| C3.3.2 Besoins en compétences + plan de dev | | [competences-plan](./bloc-3/competences-plan.md) | #72 | ✅ |
| C3.4.1 Comptes rendus + points de validation + satisfaction | | [comptes-rendus](./bloc-3/comptes-rendus.md) | #73 | ✅ |
| C3.4.2 Démonstration | ⛔ | [demonstration](./bloc-3/demonstration.md) (script) | #74 | ✅ |
| — Deck + script oral 45' + répétition (démo) | | [script-oral](./bloc-3/script-oral.md) ✅ · deck `.pptx` **en pause** | #75 | 🟦 script fait, deck en attente |
| — Dossier de pilotage (support) | | `certificationdoc/Dossier-Bloc3-ktayl-iam.docx` | — | ✅ |

**Éliminatoires 3/3 ✅** (C3.1, C3.2.1, C3.4.2). **Cadrage** : l'IS ktayl-solution = commanditaire, les 15
rôles = équipe simulée (le candidat les incarne). **À prévoir** : deck PowerPoint (en pause) + **répétition
de la démo live** sur l'environnement déployé.

---

## Bloc 4 — MCO 📄

| Compétence | ⛔ | Livrable | Issue | Statut |
|---|:--:|---|---|---|
| C4.1.1 MàJ des dépendances | | [dependances](./bloc-4/dependances.md) (Dependabot) | #27 | ✅ |
| C4.1.2 Système de supervision + alerte | ⛔ | [supervision](./bloc-4/supervision.md) | #28 | ✅ |
| C4.2.1 Consignation des anomalies | ⛔ | [consignation-anomalies](./bloc-4/consignation-anomalies.md) | #29 | ✅ |
| C4.2.2 Créer/déployer un correctif | | [traitement-anomalie](./bloc-4/traitement-anomalie.md) | #30 | ✅ |
| C4.3.1 Axes d'amélioration | | [recommandations](./bloc-4/recommandations.md) | #31 | ✅ |
| C4.3.2 Journal des versions | ⛔ | [journal-versions](./bloc-4/journal-versions.md) | #32 | ✅ |
| C4.3.3 Collaboration support client | | [support-client](./bloc-4/support-client.md) | #33 | ✅ |
| — Assemblage du dossier ≤ 20 p + vérif éliminatoires | | `certificationdoc/Dossier-Bloc4-ktayl-iam.docx` | #34 | ✅ |

**Bloc 4 TERMINÉ — éliminatoires 3/3 ✅ + dossier assemblé** (page de garde encadrée · sommaire · 10 sections · annexes · pagination · 4 schémas rendus).
*(⚠ candidat : vérifier ≤ 20 p dans Word + exporter en PDF pour le dépôt.)*

---

## Ressources
- Documents officiels (grille/règlement/référentiel) : `certificationdoc/`
- Plan d'issues Bloc 2 : `certificationdoc/bloc2-backlog-plan.md`
- Board : [github.com/users/KanmegneTabouguie/projects/1](https://github.com/users/KanmegneTabouguie/projects/1)
- [Vue d'ensemble](./overview.md) · [JOURNAL](./JOURNAL.md)
