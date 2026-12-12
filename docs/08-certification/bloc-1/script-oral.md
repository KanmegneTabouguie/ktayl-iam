---
sidebar_position: 12
title: Script oral & plan de soutenance
---

# Script oral de la soutenance (30') + préparation des questions (15')

> **Artefact Bloc 1 — issue `#61`.** C'est le **fil narratif** de la soutenance orale. Il accompagne le
> **deck** (`certificationdoc/Deck-Bloc1-ktayl-iam.pptx`) — une diapositive par point ci-dessous. Durée
> cible : **~30 min de présentation + ~15 min d'échange** avec le jury.

## 1. Déroulé minuté (14 diapositives ≈ 30')

| # | Diapo | Durée | Compétence | Message clé |
|---|---|:--:|:--:|---|
| 1 | Titre | 1' | — | Qui je suis, le projet, le cadre (cadrage de ktayl-IAM) |
| 2 | Contexte & problématique | 2' | C1.1.2 | SSO sans autorisation par rôle → besoin de gouvernance |
| 3 | Parties prenantes | 2' | **C1.1.1 ⛔** | commanditaire, acteurs, futurs utilisateurs |
| 4 | Objectifs & enjeux | 2' | C1.1.2 | objectifs SMART + enjeux (sécurité, conformité) |
| 5 | Audit de l'existant & faisabilité | 3' | **C1.2.2 ⛔** | Authentik déjà là, trou de gouvernance, verdict faisable |
| 6 | Opportunités & menaces (SWOT) | 2' | C1.2.1 | forces/faiblesses, adhérences, impact environnemental |
| 7 | Risques & indicateurs | 2' | C1.2.3 | top risques priorisés + indicateurs de contrôle |
| 8 | Veille | 2' | C1.3.1 | sources, outils, évolutions classées (SCIM, DORA...) |
| 9 | Étude comparative (build vs buy) | 3' | **C1.3.2 ⛔** | sur mesure vs MidPoint vs Entra → choix justifié |
| 10 | CDCF & charge (jour-homme) | 3' | **C1.4.1 ⛔** | arbre fonctionnel + ~96 j/h (v1 ~40 j/h) |
| 11 | Budget | 2' | C1.4.2 | ~22 k€ v1, 0 licence, 0 infra, vs SaaS récurrent |
| 12 | Architecture (C4) | 3' | C1.5 | schéma C4 légendé, interactions SI, qualités |
| 13 | Préconisation & argumentaire | 2' | **C1.6 ⛔** | axes retenus + objections traitées |
| 14 | Conclusion & validation | 1' | — | demande d'adhésion / go v1 |

## 2. Script (par diapositive)

**Diapo 1 — Titre.** « Bonjour, je suis Andre Yvan Kanmegne Tabouguie. Je vous présente le **cadrage** de
ktayl-IAM, la plateforme de gouvernance des accès que j'ai conçue pour l'organisation ktayl-solution. »

**Diapo 2 — Contexte & problématique.** « Dans cette organisation, tout est derrière le SSO Authentik.
Problème : une fois connecté, un collaborateur atteint **tous** les outils — il y a authentification mais
**aucune autorisation par rôle**. La question de cadrage : comment doter l'IS d'une **source de vérité des
accès** — demander, approuver, provisionner, auditer — sans ré-implémenter l'authentification ? »

**Diapo 3 — Parties prenantes (⛔).** « Le commanditaire est la Direction de l'IS ; le RSSI porte les
exigences de sécurité. Les futurs utilisateurs sont de deux types : les **employés** (self-service) et
l'**IT/Admin** (gouvernance), plus les managers et responsables de rôle comme approbateurs. Deux systèmes
externes sont des dépendances : Authentik et ERPNext. » *(montrer la carte pouvoir/intérêt)*

**Diapo 4 — Objectifs & enjeux.** « Quatre objectifs : autoriser par rôle, imposer la double approbation,
produire une preuve d'accès, gouverner Homer + 3 apps en v1. Les enjeux : moindre privilège, conformité
DORA/ISO/RGPD, et fin de la gestion manuelle. »

**Diapo 5 — Audit & faisabilité (⛔).** « J'ai mené un audit en quatre temps. L'existant : Authentik est
déjà là et applique les accès par groupes ; ce qui manque, c'est la **couche de gouvernance**. Côté
technique : TypeScript, PostgreSQL, intégration par l'API Authentik. Contraintes : zéro licence, zéro infra
nouvelle, pas de poste managé (BYOD). **Verdict : faisable et à lancer** — la brique la plus lourde, l'auth,
existe déjà. »

**Diapo 6 — SWOT.** « Forces : Authentik en place, stack cohérente, le four-eyes comme preuve. Faiblesses :
c'est un produit réel à bâtir, cible de haute valeur. Opportunités : conformité, portfolio, coût infra nul.
Menaces : compromission, dépendances amont, dérive. L'impact environnemental est minimal (self-hosted). »

**Diapo 7 — Risques & indicateurs.** « J'ai priorisé les risques dans un référentiel criticité =
probabilité × impact. Les plus élevés : auto-approbation et mauvais manager — traités par le four-eyes
côté serveur et le manager résolu depuis la RH. Chaque risque a un **indicateur de contrôle** : par
exemple, demandes auto-approuvées = zéro. »

**Diapo 8 — Veille.** « Ma veille couvre les standards (OIDC, SCIM), les solutions IGA, et la
réglementation (DORA, ISO, RGPD, NIS2), outillée par des flux RSS, le suivi GitHub et Dependabot. Les
évolutions sont classées : OIDC adopté, SCIM et PIM sur la roadmap, MidPoint écarté mais gardé en repli. »

**Diapo 9 — Étude comparative (⛔).** « J'ai comparé trois options : construire sur mesure, adopter MidPoint,
ou Entra ID en SaaS. Sur une grille multicritère — sécurité, intégration, réseaux, accessibilité, impact
environnemental, coût, souveraineté — le **sur mesure** l'emporte : parfaitement adapté, souverain, sans
abonnement. MidPoint est lourd (JVM/XML), le SaaS pose la souveraineté. Décision : build (ADR-006). »

**Diapo 10 — CDCF & charge (⛔).** « J'ai décomposé le besoin en un arbre fonctionnel : six fonctions
principales — catalogue, demande/double approbation, provisioning, who-has-what — puis des fonctions
secondaires et complémentaires. Chaque fonction est estimée en **jour-homme** : total ≈ **96 j/h**, dont une
**v1 mince ≈ 40 j/h**. L'UX est prise en compte : deux espaces, un stepper, responsive. »

**Diapo 11 — Budget.** « Le budget découle de la charge : 40 j/h × 500 € ≈ **22 000 €** pour la v1, **zéro
licence, zéro infra nouvelle**. Face à un SaaS récurrent par utilisateur, c'est un investissement ponctuel
qui s'amortit, avec la souveraineté des données en plus. »

**Diapo 12 — Architecture (C4).** « Voici l'architecture en modèle C4, légendée. Authentik reste l'IdP et
applique ; ktayl-IAM est la couche de gouvernance qui **décide et provisionne**. Point important : la
plateforme est **hors du chemin de connexion** — si elle tombe, les accès déjà octroyés fonctionnent.
Elle est maintenable (monolithe modulaire), sécurisée (une seule frontière d'écriture) et extensible. »

**Diapo 13 — Préconisation (⛔).** « Je préconise cinq axes : build sur mesure, four-eyes, provisioning +
réconciliation, who-has-what + audit, et un démarrage par un périmètre mince. J'anticipe vos objections :
‘trop risqué ?' → v1 mince + repli d'achat ; ‘et si ça tombe ?' → hors chemin de connexion ; ‘pourquoi pas
du marché ?' → l'étude comparative répond. »

**Diapo 14 — Conclusion.** « En résumé : un cadrage complet — parties prenantes, faisabilité, risques,
comparatif, charge, budget, architecture — qui converge vers une plateforme sur mesure, conforme et
souveraine. Je sollicite votre validation pour lancer la v1. Merci. »

## 3. Banque de questions anticipées (les 15')

| Question probable du jury | Réponse préparée |
|---|---|
| Pourquoi ne pas tout mettre dans Authentik directement ? | Authentik applique mais n'offre pas de workflow demande/double-approbation ni de source de vérité auditable ; c'est précisément le trou que comble la plateforme. |
| Comment garantissez-vous l'absence d'auto-approbation ? | Contrôle **côté serveur** : requester ≠ approver ; si le demandeur est le manager/owner, le leg est réassigné à un suppléant. Indicateur : 0 auto-approbation. |
| D'où vient le manager ? Peut-il être falsifié ? | Résolu depuis **ERPNext HR** (hiérarchie), jamais depuis la requête de l'utilisateur. |
| Votre estimation de charge est-elle fiable ? | Elle dérive de l'arbre fonctionnel (j/h par fonction) ; le risque de sous-estimation est suivi (écart estimé/réel ≤ 20 %) et mitigé par la v1 mince. |
| Pourquoi PostgreSQL et pas du NoSQL ? | Le modèle est fortement relationnel (App ▸ Rôle ▸ Assignation ▸ audit), avec des invariants et des jointures d'audit ; le relationnel est adapté. |
| Que se passe-t-il si Authentik est indisponible ? | Les octrois en cours sont mis en file ; les accès déjà provisionnés restent appliqués (pas de couplage au chemin de connexion). |
| Comment prouvez-vous la conformité DORA/ISO ? | Four-eyes + audit append-only + export who-has-what — le produit **est** la preuve de contrôle d'accès. |
| Et l'accessibilité ? | RGAA visé dès la conception, gate axe en CI (démontré au Bloc 2). |
| Impact environnemental concret ? | Empreinte minimale : conteneur unique + une base, self-hosted, aucune nouvelle dépense, pas d'agent sur poste. *(détail + métriques : [éco-conception](./eco-conception.md))* |
| Et la démarche RSE / numérique responsable ? | Deux volets : **éco-conception** (sobriété code+infra, 0 serveur dédié, 0 dépense nouvelle, BYOD sans agent) et **social** (RGAA éliminatoire + RGPD + moindre privilège). Détail : [éco-conception](./eco-conception.md). |
| Et si le projet grossit trop pour un build maison ? | Le repli d'achat (MidPoint) est documenté dans l'ADR-006 ; la bascule reste possible. |

## 4. Checklist de répétition

- [ ] Tenir le temps : **~30'** (2' par diapo en moyenne, 3' sur les éliminatoires 5/9/10/12).
- [ ] Vérifier que les **5 éliminatoires** sont explicitement traitées : C1.1.1 (diapo 3), C1.2.2 (5),
      C1.3.2 (9), C1.4.1 (10), C1.6 (13).
- [ ] Vulgariser : bannir le jargon non expliqué devant un auditoire client.
- [ ] Préparer le schéma C4 en grand (lisibilité jury).
- [ ] Répéter les réponses de la banque de questions (§3) à voix haute.
