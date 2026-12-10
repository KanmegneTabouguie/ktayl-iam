---
sidebar_position: 7
title: Script de démonstration (live)
---

# Script de la démonstration du logiciel

> **Artefact Bloc 3 — issue `#74`.** Couvre **C3.4.2** (⛔ éliminatoire). Critères de la grille : *le
> logiciel est utilisable ; la démonstration reprend les fonctionnalités attendues ; le vocabulaire est
> adapté à une présentation client ; la démonstration aboutit à une validation du projet.*

## 1. Objectif et posture

Démontrer, sur la **dernière version** de ktayl-IAM **en fonctionnement**, le parcours central
— **demander un accès → double validation → accès appliqué** — puis la gouvernance et la preuve d'audit,
avec un **vocabulaire client** (pas de jargon non expliqué), pour **obtenir la validation** du commanditaire.

**Pré-requis (checklist avant la démo) :**
- [ ] Backend + frontend + PostgreSQL + Authentik **démarrés** (dernière image).
- [ ] Deux comptes prêts : un **employé** demandeur + un **approbateur** (manager / role owner).
- [ ] Un **rôle** d'application dans le catalogue, avec son **propriétaire** défini.
- [ ] Onglet d'**audit** ouvert pour montrer la trace en fin de parcours.

## 2. Déroulé de la démonstration (scénario)

| # | Étape (ce que je montre) | Ce que je dis (vocabulaire client) |
|---|---|---|
| 1 | **Connexion** de l'employé (SSO Authentik) | « On se connecte **une seule fois** ; c'est le système d'identité de l'entreprise qui authentifie. » |
| 2 | Espace **`/me`** — tableau de bord self-service | « Chaque collaborateur a son espace : ses accès, ses demandes, ses validations à faire. » |
| 3 | **`/me/request`** — demander un rôle dans une application | « Je demande l'accès à une application. Le système rappelle qu'il faudra **deux validations**. » |
| 4 | Suivi **`/me/requests`** — état *par branche* | « Je **suis** ma demande : branche manager, branche responsable du rôle. Rien n'est accordé tant que les deux ne sont pas vertes. » |
| 5 | Connexion de l'**approbateur** → **`/me/approvals`** | « Côté validateur : la demande apparaît dans sa file. Il **ne peut pas** valider sa propre demande (séparation des tâches). » |
| 6 | **Première approbation** (manager) | « Une branche passe au vert ; la demande reste **en attente** de la seconde. » |
| 7 | **Seconde approbation** (role owner) | « Les **deux** validations sont là → le système **crée automatiquement l'accès** dans l'annuaire. » |
| 8 | Retour employé — l'accès est **effectif** | « Au prochain login, l'accès est **appliqué**. Zéro intervention manuelle. » |
| 9 | Espace **`/admin`** — catalogue applications/rôles | « Côté gouvernance : le référentiel des applications et de leurs rôles, chacun avec un propriétaire. » |
| 10 | **`/admin/audit`** — journal inaltérable + export | « Et la **preuve** : qui a demandé, qui a validé, quand — exportable pour un audit (DORA / ISO 27001). » |

## 3. Fonctionnalités complémentaires (si le temps le permet)

- **Collaborateurs externes** (`/admin/external-collaborators`) : onboarding gouverné (sponsor + sécurité, expiration).
- **Comptes de service** (`/admin/service-accounts`) : identités machine, mêmes garde-fous.
- **Cycle de vie** : à un départ RH, les accès sont **révoqués automatiquement** (balayage planifié).

## 4. Phrase de clôture (obtenir la validation)

> « Vous venez de voir le besoin initial résolu de bout en bout : **personne n'obtient un accès sans deux
> validations**, tout est **tracé**, et l'application d'identité applique la décision **sans geste manuel**.
> Est-ce que cela **valide** le périmètre attendu pour cette version ? »

## 5. Points de vigilance pour la démo

- Travailler sur un **jeu de données préparé** (demande/approbateur/rôle prêts) pour tenir le temps.
- Avoir un **plan B** : captures d'écran du parcours si l'environnement live a un souci (ne jamais rester bloqué).
- Nommer les acteurs en **langage métier** (employé, manager, responsable du rôle), pas en termes techniques.

## 6. Couverture de la compétence C3.4.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Le logiciel est utilisable | §1 (pré-requis : version live) + §2 (parcours réel) |
| La démonstration reprend les fonctionnalités attendues | §2 (four-eyes complet) + §3 (externes, comptes de service, cycle de vie) |
| Vocabulaire adapté à une présentation client | §2 (colonne « ce que je dis ») |
| La démonstration aboutit à une validation | §4 (phrase de clôture → validation) |
