---
sidebar_position: 6
title: Journal des versions
---

# Journal des versions déployées

> **Livrable Bloc 4 — issue `#32`.** Couvre **C4.3.2** (⛔ éliminatoire). Critères de la grille : *le
> journal de version contient les améliorations apportées (anomalies corrigées, nouvelles
> fonctionnalités) ; les correctifs déployés sont documentés.*

## 1. Un journal généré, pas rédigé à la main

ktayl-IAM tient un **journal des versions automatisé** par **release-please**, alimenté par les
**Conventional Commits**. Le dispositif (versionné dans le dépôt) :

| Fichier | Rôle |
|---|---|
| `.github/workflows/release.yml` | exécute release-please à chaque *push* sur `main` |
| `release-please-config.json` | configuration (type `node`, bump pré-1.0) |
| `.release-please-manifest.json` | version courante suivie |
| `version.txt` | chaîne de version publiée |
| `CHANGELOG.md` | **le journal** — rempli automatiquement |

**Mécanisme :** chaque message de commit porte un type (`feat:` → fonctionnalité, `fix:` → correctif,
`chore(deps):` → mise à jour de dépendance). release-please lit cet historique, calcule la prochaine
version (SemVer) et ouvre une **PR de release** qui met à jour `CHANGELOG.md` et `version.txt`. À la
fusion, un **tag** et une **GitHub Release** sont publiés. Le journal est donc un **sous-produit
fidèle** de ce qui a réellement été livré — il ne peut pas diverger du code.

```mermaid
flowchart LR
    C["commits conventionnels\nfeat / fix / chore(deps)"]
    RP["release-please\n(release.yml sur main)"]
    PR["PR de release\nCHANGELOG.md + version.txt"]
    REL["Tag + GitHub Release\n(version SemVer)"]
    C --> RP --> PR --> REL
```

## 2. Exemplaire du journal (version 0.1.0)

Extrait représentatif, regroupé par nature, tel que produit depuis l'historique conventionnel du dépôt
(les numéros renvoient aux *pull requests*) :

### Nouvelles fonctionnalités (`feat`)

| Changement | Réf. |
|---|---|
| Self-service *My Access* + demandes d'accès par lot traçables (ADR-017) | #133 |
| Boîte aux lettres = e-mail Authentik sous LDAP + flow de récupération (ADR-016) | #129 |
| *Birthright* workplace + boîte entreprise pour collaborateurs externes (ADR-015) | #126 |
| Miroir d'engagement + expiration d'accès en fin de contrat (ADR-014) | #124 |
| Workflow d'onboarding n8n durci (HMAC + idempotence + routage dev/prod, ADR-013b) | #120, #121 |
| Déclencheur webhook n8n + *writeback* par clé de service (ADR-013) | #118 |
| Modèle d'engagement de la main-d'œuvre + événement *onboarded* (ADR-012) | #116, #117 |
| Lien de paie collaborateur externe → référence fournisseur finance (IGA-07, ADR-010) | #115 |
| Console d'administration des collaborateurs externes (IGA-07) | #111 |
| Provisioning Authentik des collaborateurs approuvés (invitation cadrée) | #109 |
| Demande collaborateur externe + four-eyes Sponsor + Sécurité | #108 |

### Anomalies corrigées (`fix`)

| Correctif déployé | Réf. |
|---|---|
| Résolution de dépendances npm (`--legacy-peer-deps`, cohérence CI ↔ local, ERESOLVE `@eslint/js`) | — |
| Dockerfile frontend : `npm ci --legacy-peer-deps` | #113 |
| Idempotence du provisioning Authentik (invariant « un octroi = une appartenance ») | cf. [traitement](./traitement-anomalie.md) |

### Qualité & outillage (`chore`, `ci`)

| Changement | Réf. |
|---|---|
| CI *standalone* backend + frontend | — |
| Clean-code floor ESLint (backend + frontend) | #134, #135 |
| Build souverain de l'image backend (registre GitLab → Gitea) | — |
| Mises à jour hebdomadaires des dépendances (Dependabot) | cf. [dépendances](./dependances.md) |

## 3. Ce que le journal garantit

- **Traçabilité des correctifs déployés** — chaque `fix:` fusionné apparaît dans le CHANGELOG avec son
  numéro de PR, donc le commit, la revue et l'exécution de CI associés.
- **Lisibilité des améliorations** — fonctionnalités et corrections sont séparées, versionnées (SemVer)
  et datées par la release.
- **Zéro dérive** — le journal étant généré depuis les commits, il reflète exactement ce qui est sur
  `main` : impossible d'oublier d'y consigner un correctif livré.

## 4. Couverture de la compétence C4.3.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Le journal contient les améliorations (anomalies corrigées + nouvelles fonctionnalités) | §2 (sections *fonctionnalités* et *anomalies corrigées*) |
| Les correctifs déployés sont documentés | §2 (*anomalies corrigées*) + §3 (traçabilité `fix:` → PR → release) |
