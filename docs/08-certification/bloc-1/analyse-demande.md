---
sidebar_position: 2
title: Analyse de la demande, objectifs & enjeux
---

# Analyse de la demande, des objectifs et des enjeux

> **Artefact Bloc 1 — issue `#51`.** Couvre **C1.1.2**. Critères de la grille : *l'analyse de la demande
> permet de recenser les besoins et attentes ; elle est structurée et définit les objectifs et enjeux ; la
> problématique du client est identifiée ; des pistes de solutions cohérentes émergent.*

## 1. Recueil du besoin (entretien d'explicitation)

Reconstitution de l'entretien de cadrage avec le commanditaire (Direction de l'IS + RSSI) :

| Question posée | Réponse du commanditaire |
|---|---|
| Quel est le déclencheur ? | *« Une fois connecté au SSO, un utilisateur atteint TOUS les outils : il y a authentification mais aucune autorisation par rôle, application par application. »* |
| Qu'avez-vous déjà tenté ? | *« On a corrigé le symptôme visible sur le portail Homer (séparation en deux portails), mais ça ne règle pas le fond. »* |
| Qu'attendez-vous vraiment ? | *« Une façon gouvernée de dire, pour chaque application, qui a quel rôle et pourquoi, et de l'octroyer/révoquer à un seul endroit. »* |
| Quelles exigences non négociables ? | *« Moindre privilège, traçabilité pour l'audit (DORA/ISO 27001), et surtout ne JAMAIS un octroi sur une seule validation. »* |
| Quelle contrainte de contexte ? | *« On est en BYOD : pas de poste managé. L'identité est notre périmètre de sécurité. »* |
| Pourquoi pas un IAM du cloud ? | *« Notre SI est **on-premise et souverain** : les données d'identité sont régulées (assurance, DORA). Pas question de les externaliser chez un IAM cloud (Entra, Okta). On garde notre IdP auto-hébergé, Authentik, et on construit la gouvernance par-dessus. »* |

## 2. Besoins et attentes recensés

| # | Besoin exprimé | Partie prenante |
|---|---|---|
| B1 | Autoriser par **rôle, application par application** (pas seulement authentifier) | Direction, RSSI |
| B2 | Un **point unique** pour octroyer/révoquer un accès | IT / Admin |
| B3 | Une **double validation** (manager + responsable du rôle) avant tout octroi | RSSI |
| B4 | Voir **qui a quel accès** (preuve d'audit exportable) | Auditeur, RSSI |
| B5 | **Self-service** : l'employé demande, suit, approuve ses legs | Employé, Manager |
| B6 | Ne **pas ré-implémenter l'authentification** (Authentik reste l'IdP) | Architecte, IT |
| B7 | Solution **on-premise / souveraine** sur l'IdP auto-hébergé — **pas de IAM cloud** (données d'identité régulées) | Direction, RSSI |

## 3. Analyse structurée — objectifs & enjeux

### Objectifs (SMART)
- **O1** — Rendre chaque application **autorisable par rôle** et provisionner le résultat dans Authentik.
- **O2** — Imposer la **double approbation** (four-eyes) sur 100 % des octrois, sans auto-approbation.
- **O3** — Produire une **preuve d'accès** (who-has-what) exportable et inaltérable.
- **O4** — Gouverner, dès la v1, le portail Homer **+ au moins 3 applications**.

### Enjeux (par partie prenante)
| Enjeu | Pour qui | Nature |
|---|---|---|
| Réduire la surface d'attaque (moindre privilège) | RSSI | Sécurité |
| Conformité **DORA / ISO 27001 / RGPD** (contrôle d'accès + audit) | Direction, Auditeur | Réglementaire |
| Supprimer la gestion manuelle des groupes (erreurs, oublis) | IT | Opérationnel |
| Un **livrable portfolio** de niveau expert (build sur mesure) | Candidat | Stratégique |

## 4. Problématique du client

> **Comment doter l'IS d'une source de vérité des accès — demande, double approbation, provisioning,
> audit — qui impose le moindre privilège et la traçabilité, sans ré-implémenter l'authentification déjà
> assurée par Authentik ?**

## 5. Pistes de solutions (cohérentes avec la problématique)

| Piste | Description | Verdict |
|---|---|---|
| **P1 — Adopter une suite IGA du marché** (MidPoint) | déployer et configurer un progiciel | étudiée (voir [étude comparative](./etude-comparative.md)) |
| **P2 — Construire une plateforme sur mesure** sur Authentik | NestJS + Next.js + PostgreSQL, Authentik en IdP | **piste retenue** (ADR-006) |
| **P3 — Gérer les groupes Authentik à la main** | statu quo outillé | rejetée (ni gouvernance, ni audit, ni four-eyes) |

Ces pistes sont départagées par l'[étude comparative](./etude-comparative.md) (C1.3.2) et la
[faisabilité](./audit-existant.md) (C1.2.2).

## 6. Couverture de la compétence C1.1.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Besoins et attentes recensés | §1 (entretien) + §2 (tableau B1–B6) |
| Analyse structurée → objectifs + enjeux | §3 (objectifs SMART + enjeux par PP) |
| Problématique client identifiée | §4 |
| Pistes de solutions cohérentes | §5 (P1/P2/P3 → renvoi étude comparative) |
