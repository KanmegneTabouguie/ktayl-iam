---
sidebar_position: 8
title: CDCF & macro-chiffrage (charge)
---

# Cahier des charges fonctionnel & estimation de la charge

> **Artefact Bloc 1 — issue `#57`.** Couvre **C1.4.1** (⛔ éliminatoire). Critères de la grille : *les
> fonctions sont recensées, caractérisées, ordonnées et hiérarchisées (principales / secondaires /
> complémentaires) ; la charge est exprimée en jour-homme ; l'outil d'analyse fonctionnelle est explicité ;
> la couverture technique des besoins est argumentée ; l'expérience utilisateur est prise en compte.*

## 1. Outil d'analyse fonctionnelle

L'analyse fonctionnelle est conduite par un **découpage en epics → fonctionnalités** (méthode retenue :
arbre fonctionnel + user stories, outillé par le backlog GitHub). Chaque fonction est **caractérisée**
(principale / secondaire / complémentaire) et estimée en **jour-homme (j/h)**.

## 2. Diagrammes fonctionnels (arbre + cas d'utilisation)

### 2.1 Arbre fonctionnel

```mermaid
flowchart TD
    ROOT["ktayl-IAM\nGouvernance des accès"]
    F1["F1 Catalogue\napplications & rôles"]
    F2["F2 Demande →\ndouble approbation"]
    F3["F3 Provisioning\nAuthentik + réconciliation"]
    F4["F4 Who-has-what\n+ audit"]
    F5["F5 Cycle de vie\nJML (arrivée/mutation/départ)"]
    F6["F6 Extensions\n(externes, comptes service, PIM...)"]
    ROOT --> F1 & F2 & F3 & F4 & F5 & F6
    F1 --> F1a["app + tier + réf Authentik"]
    F1 --> F1b["rôles + role owner"]
    F2 --> F2a["demande self-service"]
    F2 --> F2b["leg manager + leg role owner"]
    F2 --> F2c["séparation des tâches"]
    F3 --> F3a["écriture groupe idempotente"]
    F3 --> F3b["réconciliateur anti-dérive"]
    F4 --> F4a["vue par user / par app"]
    F4 --> F4b["audit append-only + export"]
    F6 --> F6a["externes (IGA-07) · comptes de service (IGA-06)"]
    F6 --> F6b["certification (IGA-03) · SoD (IGA-05)"]
    F6 --> F6c["PIM (IGA-07) · accès conditionnel (IGA-08)"]
    F6 --> F6d["SCIM (IGA-04) · authz workload/agent (IGA-09)"]
```

### 2.2 Diagramme de cas d'utilisation (UML)

Vue **UML** complémentaire : elle relie les **acteurs** (cf. [parties prenantes](./parties-prenantes.md))
aux **fonctions** du système, et distingue les **acteurs secondaires** (systèmes : Authentik pour le
provisioning, ERPNext HR pour la résolution du manager).

![Diagramme de cas d'utilisation (UML) de ktayl-IAM](./img/diagram-use-case.png)

## 3. Recensement, hiérarchisation & charge (jour-homme)

| # | Fonction | FR | Niveau | Charge (j/h) |
|---|---|---|---|:--:|
| F1 | **Catalogue** applications + rôles (role owner) | FR-2 | **Principale** | 4 |
| F2 | **Demande → double approbation** (four-eyes, SoD) | FR-4 | **Principale** | 8 |
| F3 | **Provisioning Authentik** idempotent + **réconciliation** | FR-3, FR-7 | **Principale** | 6 |
| F4 | **Who-has-what** + **audit** inaltérable + export | FR-5, FR-6 | **Principale** | 4 |
| F5 | **Cycle de vie JML** (arrivée/mutation/départ, matricule) | — | Secondaire | 6 |
| F6 | **Lecture annuaire** Authentik + **login OIDC** admin | FR-1 | Secondaire | 2 |
| F7 | **Collaborateurs externes** (sponsor + Security, expiry) | IGA-07 | Secondaire | 5 |
| F8 | **Comptes de service** (identités machine, four-eyes) | IGA-06 | Secondaire | 3 |
| F9 | **Supervision / santé** + journalisation | — | Complémentaire | 2 |
| F10 | **Certification d'accès** (recertification) | IGA-03 | Complémentaire | 5 |
| F11 | **SCIM** vers apps métier | IGA-04 | Complémentaire | 5 |
| F12 | **SoD** (combinaisons toxiques) | IGA-05 | Complémentaire | 4 |
| F13 | **PIM / accès juste-à-temps** | IGA-07 | Complémentaire | 5 |
| F14 | **Accès conditionnel** (tier → policy Authentik, MFA risk-based) | IGA-08 | Complémentaire | 5 |
| F15 | **Autorisation workload / agent IA** (scopes + token scopé) | IGA-09 | Complémentaire | 5 |
| F16 | **Notifications transactionnelles** (mail manager + role owner + demandeur) | #63/#64 | Complémentaire | 2 |
| | **Sous-total fonctionnel** | | | **71** |

### Charges transverses

| Poste | Charge (j/h) |
|---|:--:|
| Conception / architecture / ADR | 5 |
| Tests (unitaires + intégration + recette) | 8 |
| CI/CD + déploiement (dev + prod) | 4 |
| Sécurité (durcissement, OWASP, audit) | 4 |
| Documentation (technique + exploitation) | 4 |
| **Sous-total transverse** | **25** |

> **Charge totale estimée ≈ 96 j/h.** Le périmètre **v1 (fonctions principales F1–F4 + transverses
> essentielles)** ≈ **40 j/h** ; le reste (F5–F16) relève des itérations suivantes (roadmap) — **toutes
> livrées à date** (IGA-01→09, releases v0.1.x). Le cadrage incrémental initial est donc validé par la
> livraison réelle.

## 4. Couverture technique argumentée

Chaque fonction se réalise avec la stack retenue **sans verrou** : F1/F4 = CRUD NestJS + PostgreSQL ;
F2 = workflow (machine à états) ; F3 = client API Authentik idempotent ; F6 = OIDC Authentik. La couverture
est **complète** car la brique la plus lourde (l'authentification) est déléguée à Authentik — le projet ne
développe que la **gouvernance**.

## 5. Prise en compte de l'expérience utilisateur

- **Deux espaces** distincts (`/me` employé, `/admin` IT) → chaque population voit ce qui la concerne.
- Un **stepper** rend lisible l'état d'une demande à chaque leg (manager / role owner).
- **Web-first / responsive** (BYOD), accessibilité **RGAA** visée dès la conception (gate axe en CI).

## 6. Périmètre (inclusions / exclusions)

Un cahier des charges délimite explicitement le périmètre :

| Dans le périmètre v1 | Hors périmètre v1 |
|---|---|
| Catalogue applications + rôles | Certification d'accès (IGA-03) → itération |
| Demande → double approbation (four-eyes) | SCIM vers apps métier (IGA-04) → itération |
| Provisioning Authentik + réconciliation | SoD / combinaisons toxiques (IGA-05) → itération |
| Who-has-what + audit + export | PIM / accès juste-à-temps (IGA-07) → itération |
| Gouvernance de Homer + 3 applications | Accès conditionnel / MFA risk-based (IGA-08) → itération |
| Comptes de service (IGA-06) → itération | Autorisation workload / agent IA (IGA-09) → itération |

> **Mise à jour post-livraison :** les items « → itération » ci-dessus (IGA-03, 04, 05, 06, 07, 08, 09) ont
> **tous été livrés** dans les itérations v1→v9 (cf. [STATUS](../STATUS.md) + [JOURNAL](../JOURNAL.md)). Ils
> étaient **délibérément hors du périmètre v1** initial : le cahier reflète le cadrage d'origine (v1 mince)
> **et** son extension incrémentale effective.

**Exclusions dures** (jamais dans ce produit) : ré-implémentation de l'authentification (déléguée à
Authentik), autorisation au niveau *donnée* **à l'intérieur** des applications, portail public (admin-first).

## 7. Exigences non-fonctionnelles (NFR)

Un CDCF complet précise aussi le **non-fonctionnel**. Extrait du registre NFR — la plateforme octroie des
accès, donc **sécurité et correction dominent** :

| Domaine | Exigence | Cible |
|---|---|---|
| Sécurité | login SSO + MFA, admin/approbateur uniquement | pas d'application publique |
| Sécurité | double approbation imposée **côté serveur**, pas d'auto-approbation | 100 % des octrois |
| Sécurité | jeton Authentik à **moindre privilège** (ESO→Vault) | aucun secret en Git |
| Disponibilité | **pas de couplage au chemin de connexion** | les accès déjà octroyés survivent à une panne |
| Disponibilité | latence d'octroi après les 2 approbations | < 10 s |
| Correction | sync **idempotent** (un octroi = une appartenance) | aucune appartenance perdue |
| Données | sauvegarde de la base d'assignations | RPO ≤ 24 h, restauration testée |
| Observabilité | métriques demandes / octrois / dérives | → Prometheus / Grafana |
| Coût | une petite API + UI + PostgreSQL, dans le quota | aucune dépense cloud |

## 8. Couverture de la compétence C1.4.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Fonctions recensées, caractérisées, ordonnées, hiérarchisées | §2 (arbre + cas d'utilisation) + §3 (niveau principale/secondaire/complémentaire) |
| Charge exprimée en jour-homme | §3 (colonne charge + total ≈ 96 j/h) |
| Outil d'analyse fonctionnelle explicité | §1 (arbre fonctionnel + user stories) + §2.2 (cas d'utilisation UML) |
| Couverture technique argumentée | §4 |
| Expérience utilisateur prise en compte | §5 |
