---
sidebar_position: 11
title: Préconisation & argumentaire client
---

# Préconisation et argumentaire client

> **Artefact Bloc 1 — issue `#60`.** Couvre **C1.6** (⛔ éliminatoire). Critères de la grille : *le cadre du
> projet et les solutions techniques préconisées sont exposés ; les choix sont argumentés et prennent en
> compte la problématique du client ; le vocabulaire est professionnel et vulgarisé pour l'auditoire ; les
> objections sont prises en compte et traitées ; les supports de communication sont adaptés et cohérents.*

## 1. Rappel du cadre (en une phrase pour le client)

> Aujourd'hui, une fois connecté, un collaborateur atteint **tous** les outils. Nous proposons une
> plateforme qui décide **qui a quel rôle dans quelle application**, avec une **double validation** avant
> tout octroi, et qui en garde la **preuve** — sans rien changer à la façon de se connecter.

## 2. Les axes de solution préconisés

| Axe | Préconisation | Bénéfice pour le client |
|---|---|---|
| **A1 — Construire sur mesure** sur Authentik | une plateforme NestJS + Next.js + PostgreSQL | adaptée au besoin exact, souveraine, sans abonnement |
| **A2 — Double approbation (four-eyes)** | manager **+** responsable du rôle avant tout octroi | preuve de contrôle directe pour l'audit (DORA/ISO) |
| **A3 — Provisioning + réconciliation** | écrire les groupes Authentik automatiquement, corriger les dérives | fin de la gestion manuelle, moins d'erreurs |
| **A4 — Who-has-what + audit inaltérable** | preuve d'accès exportable | conformité et visibilité immédiates |
| **A5 — Démarrage par un périmètre mince** | v1 = Homer + 3 applications (~40 j/h) | valeur rapide, risque maîtrisé |

## 3. Argumentaire (réponse à la problématique)

- **Le problème du client** — « authentification sans autorisation par rôle » — est résolu **à la racine** :
  la plateforme devient la **source de vérité** des accès et provisionne Authentik, qui applique.
- **Le moindre privilège et la traçabilité** (exigences non négociables du RSSI) sont **intégrés par
  conception** : four-eyes sans auto-approbation, audit append-only.
- **Le coût** est un **investissement ponctuel** (~22 k€ pour la v1), sans licence ni infra nouvelle, contre
  un abonnement SaaS récurrent et des données hors site.

## 4. Vulgarisation (vocabulaire adapté à l'auditoire)

| Terme technique | Formulation pour le client |
|---|---|
| Provisioning | « créer automatiquement le bon accès dans l'annuaire » |
| Four-eyes / séparation des tâches | « deux personnes différentes valident, jamais soi-même » |
| Réconciliation | « détecter et corriger un accès modifié à la main » |
| Idempotent | « faire deux fois l'opération donne le même résultat, sans doublon » |
| IdP (Authentik) | « le système qui gère les connexions, qu'on garde tel quel » |

## 5. Traitement des objections (anticipées)

| Objection du client | Réponse |
|---|---|
| *« Construire, n'est-ce pas trop long/risqué ? »* | On démarre par un **périmètre mince** (v1 ≈ 40 j/h) qui livre de la valeur vite ; l'achat (MidPoint) reste un **repli** documenté. |
| *« Et si la plateforme tombe, on perd l'accès ? »* | Non : elle est **hors du chemin de connexion** — les accès déjà octroyés continuent de fonctionner (Authentik les détient). |
| *« Pourquoi pas une solution du marché ? »* | L'[étude comparative](./etude-comparative.md) montre qu'un progiciel est **lourd et surdimensionné** pour notre besoin, et le SaaS pose la **souveraineté** des données. |
| *« Comment prouver la conformité ? »* | Le produit **EST** la preuve : four-eyes + audit inaltérable + export who-has-what (DORA/ISO 27001). |
| *« Le coût ? »* | Investissement ponctuel sans licence ni infra ; pas d'abonnement par utilisateur. |

## 6. Supports de communication

- **Deck de présentation** (support de la soutenance) reprenant les artefacts (cartographies, SWOT, audit,
  risques, étude comparative, CDCF/charge, budget, architecture C4) — cohérent avec ce discours.
- **Schéma C4 légendé** pour rendre l'architecture lisible par un auditoire mixte.
- **Tableau de synthèse** des axes (§2) comme fil conducteur de la demande de validation.

## 7. Couverture de la compétence C1.6 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Cadre + solutions techniques exposés ; choix argumentés vs problématique client | §1 + §2 + §3 |
| Vocabulaire professionnel vulgarisé | §4 |
| Objections prises en compte et traitées | §5 |
| Supports de communication adaptés et cohérents | §6 |
