---
sidebar_position: 6
title: Veille technique, techno & réglementaire
---

# Veille technique, technologique et réglementaire

> **Artefact Bloc 1 — issue `#55`.** Couvre **C1.3.1**. Critères de la grille : *une synthèse des sources
> identifie la stratégie de veille et les objectifs ; les outils de veille sélectionnés et leurs bénéfices
> sont explicités ; les évolutions issues de la veille sont classifiées et justifiées au regard de leur
> impact métier et environnemental.*

## 1. Stratégie et objectifs de veille

| Objectif de veille | Pourquoi (pour ktayl-IAM) |
|---|---|
| Suivre les **standards d'identité** (OIDC, SCIM) | garantir l'interopérabilité et ne pas réinventer les protocoles |
| Suivre les **solutions IGA** (MidPoint, Entra, Okta) | nourrir l'étude comparative + le repli d'achat |
| Suivre la **réglementation** (DORA, ISO 27001, RGPD, NIS2) | rester conforme (le produit EST la preuve d'audit) |
| Suivre l'**éco-conception** logicielle | limiter l'empreinte (sobriété, self-hosted) |

## 2. Méthodologie et sources

```mermaid
flowchart LR
    S["Sources\nstandards · éditeurs · régulateurs · communauté"]
    O["Outils\nflux RSS · newsletters · GitHub watch · CVE feeds"]
    T["Tri & synthèse\npertinence métier + impact"]
    A["Classification\nà adopter / surveiller / écarter"]
    S --> O --> T --> A
```

| Type de source | Exemples | Fréquence |
|---|---|---|
| **Standards** | OpenID Foundation (OIDC), IETF (OAuth2), SCIM (RFC 7643/7644) | ponctuelle (publication) |
| **Éditeurs / solutions** | Authentik (release notes + GitHub), Evolveum MidPoint, Microsoft Entra | mensuelle |
| **Régulateurs** | EIOPA/ACPR (DORA), ANSSI, CNIL (RGPD), ISO | trimestrielle |
| **Sécurité** | OWASP, flux **CVE / GitHub Security Advisories** (dépendances) | hebdomadaire (automatisée) |
| **Communauté** | conférences, réseaux professionnels, blogs spécialisés IAM | continue |

## 3. Outils de veille et bénéfices

| Outil | Usage | Bénéfice |
|---|---|---|
| **Flux RSS / newsletters** | standards, éditeurs, régulateurs | centralise la publication, faible coût |
| **GitHub watch / releases** | Authentik, NestJS, Next.js | suivre les évolutions des briques utilisées |
| **Dependabot + CVE feeds** | dépendances du code (automatisé) | **détection automatique** des failles connues (voir [Bloc 4](../bloc-4/dependances.md)) |
| **Réseaux professionnels / conférences** | tendances IAM/IGA | anticiper (PIM, accès conditionnel, identité d'agent) |

## 4. Évolutions issues de la veille (classifiées & justifiées)

| Évolution | Classification | Justification (impact métier / environnemental) |
|---|---|---|
| **OIDC / OAuth2** | **adopté** | standard d'authentification — réutilisé via Authentik, zéro réinvention |
| **SCIM** (provisioning inter-applications) | **à adopter (roadmap IGA-04)** | automatise le deprovisioning → réduit le risque d'accès orphelin |
| **DORA / ISO 27001** (contrôle d'accès + audit) | **contrainte adoptée** | le four-eyes + l'audit inaltérable **sont** la preuve de conformité |
| **RGPD** (minimisation, rétention) | **contrainte adoptée** | la plateforme traite des identités → minimisation + audit d'accès |
| **PIM / accès juste-à-temps** | **surveillé (roadmap IGA-07)** | réduit le privilège permanent (moindre privilège temporel) |
| **Accès conditionnel / MFA risk-based** | **surveillé (roadmap IGA-08)** | orchestré sur Authentik, pas ré-implémenté |
| **MidPoint (progiciel IGA)** | **écarté (repli)** | lourd (Java/XML) pour notre besoin — gardé comme alternative d'achat |
| **Éco-conception / self-hosted** | **adopté** | empreinte minimale, aucune dépense cloud nouvelle |

## 5. Couverture de la compétence C1.3.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Synthèse des sources → stratégie + objectifs | §1 + §2 |
| Outils de veille sélectionnés + bénéfices | §3 |
| Évolutions classifiées et justifiées (impact métier + environnemental) | §4 |
