---
sidebar_position: 4
title: Audit de l'existant & faisabilité technique
---

# Démarche d'audit et faisabilité technique

> **Artefact Bloc 1 — issue `#53`.** Couvre **C1.2.2** (⛔ éliminatoire). Critères de la grille : *la
> démarche d'audit est documentée et argumentée ; l'étude technique comprend les langages, bases de
> données, architecture et applications existantes ; les contraintes techniques et financières sont
> identifiées ; un avis critique sur la faisabilité est formulé.*

## 1. Démarche d'audit (documentée & argumentée)

L'audit suit une démarche en quatre temps, choisie pour **décider du lancement** et **dimensionner les
moyens** :

```mermaid
flowchart LR
    A["1. Inventaire\nde l'existant (SI + infra)"]
    B["2. Analyse technique\nlangages · BDD · archi · apps"]
    C["3. Contraintes\ntechniques + financières"]
    D["4. Avis critique\nde faisabilité"]
    A --> B --> C --> D
```

**Pourquoi cette démarche :** on part de ce qui existe déjà (ne pas reconstruire l'authentification), on
qualifie l'écart fonctionnel (le « trou » de gouvernance), puis on confronte aux contraintes avant de
trancher. Sources de l'audit : inventaire du SI, configuration Authentik, dépôts de code, quotas cluster.

## 2. Inventaire de l'existant

| Brique existante | État | Conséquence pour le projet |
|---|---|---|
| **Authentik** (IdP/SSO) | en place, authentifie tout le monde, applique les accès par **groupes** | **à réutiliser** — ktayl-IAM écrit les groupes, ne ré-implémente pas l'auth |
| **Autorisation par rôle** | **absente** — une fois connecté, l'utilisateur atteint tous les outils | **le besoin** : couche de gouvernance à construire |
| **Portail Homer** | corrigé par un palliatif (deux portails group-gated) | symptôme visible → première application gouvernée |
| **ERPNext / HR** | en place | source du **manager** + du **matricule** (clé métier) |
| **Gestion des groupes** | **manuelle** (à la main dans Authentik) | source d'erreurs/oublis → à automatiser + auditer |
| **Hébergement / souveraineté** | SI **on-premise / self-hosted** (cluster souverain) ; IdP **auto-hébergé** (Authentik) | **exclut un IAM cloud** (Entra/Okta SaaS) : données d'identité régulées → **construire sur Authentik** |

## 3. Étude technique

| Dimension | Existant / choix | Remarque |
|---|---|---|
| **Langages** | TypeScript (bout en bout) | un seul langage API + UI (cohérence, typage fort) |
| **Base de données** | **PostgreSQL** (relationnel) | source de vérité Applications/Rôles/Assignations/Audit |
| **Architecture existante** | SSO Authentik + applications derrière forward-auth | la plateforme s'**insère au-dessus** (couche de gouvernance), hors du chemin de requête |
| **Applications / outils** | Homer, Grafana, ERPNext, etc. (gated par groupes) | premières applications à gouverner |
| **Intégration** | API Authentik (écrire groupes/appartenances, lire l'annuaire) | jeton à moindre privilège |

## 4. Contraintes

### Techniques
| Contrainte | Détail |
|---|---|
| Hébergement | cluster self-hosted déjà en place ; namespace à quota |
| Souveraineté | SI **on-premise** + données d'identité **régulées** (assurance / DORA) → un **IAM cloud** (Entra/Okta SaaS) exfiltrerait l'identité hors site : **exclu** |
| Système / runtime | conteneur Node.js ; image unique ; pas d'agent sur poste (BYOD) |
| Volume de données | identités d'une PME-type + assignations ; faible volumétrie |
| Nombre d'utilisateurs | employés de l'IS + IT + approbateurs ; charge faible |
| Disponibilité | **pas de couplage au chemin de connexion** : si la plateforme tombe, les accès déjà octroyés fonctionnent toujours (Authentik détient les groupes) |

### Financières
| Poste | Contrainte |
|---|---|
| Licences | **aucune** (briques open-source : NestJS, Next.js, PostgreSQL, Authentik) |
| Infrastructure | **aucune dépense nouvelle** (rentre dans le quota existant — NFR COST-1) |
| Ressources humaines | **un** développeur expert (le candidat) → la charge est le vrai coût (voir [budget](./budget.md)) |

## 5. Avis critique de faisabilité

> **Verdict : le projet est faisable et doit être lancé.**

- **Techniquement faisable** : la brique la plus coûteuse (l'authentification/SSO) **existe déjà** (Authentik) ;
  ktayl-IAM n'ajoute qu'une **couche de gouvernance** bien délimitée (CRUD + workflow + intégration), dans une
  stack maîtrisée (TypeScript). Aucun verrou technologique.
- **Financièrement soutenable** : zéro licence, zéro infra nouvelle ; le coût se résume à la **charge de
  développement** (chiffrée au [CDCF/charge](./cdcf-charge.md)).
- **Risque principal maîtrisable** : c'est une **cible de haute valeur** (elle octroie des accès) → l'audit
  impose d'emblée les contre-mesures (jeton à moindre privilège, default-deny, audit inaltérable,
  réconciliation) détaillées dans les [risques](./risques.md).
- **Alternative d'achat** (MidPoint) écartée par l'[étude comparative](./etude-comparative.md), mais
  **conservée** comme repli si l'échelle l'exige un jour.

## 6. Couverture de la compétence C1.2.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Démarche d'audit documentée et argumentée | §1 (4 temps + justification) |
| Étude technique (langages, BDD, archi, applications) | §2 + §3 |
| Contraintes techniques et financières | §4 |
| Avis critique de faisabilité | §5 (verdict argumenté) |
