---
sidebar_position: 1
title: Cartographie des parties prenantes
---

# Cartographie des parties prenantes

> **Artefact Bloc 1 — issue `#50`.** Couvre **C1.1.1** (⛔ éliminatoire). Critères de la grille :
> *la cartographie permet d'identifier les acteurs (développeurs, architectes, administrateurs, clients,
> acteurs externes), de comprendre leurs rôles et niveaux d'implication ; les caractéristiques des futurs
> utilisateurs sont identifiées et détaillées.*

## 1. Le commanditaire et le périmètre

Le **commanditaire** est l'organisation **ktayl-solution IS** (un assureur), dont le système d'information
repose entièrement sur l'identité : tous les outils sont derrière le SSO **Authentik**. Le projet
**ktayl-IAM** est la plateforme de **gouvernance des accès** (IAM/IGA) demandée par cette organisation.
Le périmètre : décider, enregistrer et provisionner *qui a quel rôle dans quelle application*, sans
ré-implémenter l'authentification.

## 2. Cartographie des acteurs (rôles × implication)

| Acteur | Catégorie | Rôle sur le projet | Implication |
|---|---|---|---|
| **Direction de l'IS (commanditaire)** | Client | fixe le besoin, valide le cadrage et le budget | **Décideur** (valide / finance) |
| **RSSI / Sécurité** | Client interne | exige moindre privilège, audit, séparation des tâches | **Consulté fort** (exigences de sécurité) |
| **Expert développeur (candidat)** | Équipe | cadre, conçoit, développe, pilote, maintient | **Responsable** (réalise) |
| **Architecte solution** | Équipe | choix d'architecture, étude comparative, ADR | **Responsable** (conçoit) |
| **Administrateur / IT** | Utilisateur + exploitant | gouverne les accès (catalogue, demandes, audit) | **Acteur principal** (usage quotidien) |
| **App owner (propriétaire d'application)** | Utilisateur | déclare les rôles de son application | **Contributeur** (référentiel) |
| **Manager** | Utilisateur | approuve la 1ʳᵉ branche du four-eyes | **Acteur** (approbation) |
| **Role owner (responsable de rôle)** | Utilisateur | approuve la 2ᵈᵉ branche du four-eyes | **Acteur** (approbation) |
| **Employé (tout collaborateur)** | Utilisateur final | demande un accès, consulte ses accès | **Acteur** (self-service) |
| **Sponsor** | Utilisateur | parraine un collaborateur externe | **Acteur** (onboarding externe) |
| **Auditeur** | Acteur externe | consomme la preuve *who-has-what* | **Consulté** (conformité) |
| **Authentik (IdP)** | Système externe | annuaire + SSO + application des accès | **Dépendance** (fournisseur d'identité) |
| **ERPNext / HR** | Système externe | **SoR RH** : matricule, hiérarchie manager, engagement + dates (JML) | **Dépendance** (source RH) |
| **n8n** | Système externe | seam d'intégration / automatisation (événements JML, writeback collaborateur externe) | **Dépendance** (intégration) |
| **Resend** (shared-infra) | Système externe | mail transactionnel sortant (notifications aux approbateurs / demandeur) | **Dépendance** (notifications) |

## 3. Les futurs utilisateurs (caractérisés)

Les deux populations d'utilisateurs, alignées sur le modèle d'autorisation à deux espaces (`/me` et
`/admin`) :

| Utilisateur | Besoins | Compétence numérique | Équipement | Contraintes |
|---|---|---|---|---|
| **Employé** | demander un accès, suivre ses demandes, approuver les legs qui lui reviennent | variable (grand public interne) | navigateur (BYOD) | ergonomie simple, parcours guidé |
| **Manager / Role owner** | approuver vite et sûrement (four-eyes) | intermédiaire | navigateur | lisibilité de l'état d'une demande |
| **Administrateur / IT** | gouverner le référentiel, auditer | avancé | navigateur | vues complètes, export, traçabilité |
| **Auditeur** | preuve d'accès (who-has-what) | avancé | navigateur | export CSV/JSON, inaltérabilité |

**Contexte BYOD** (pas de poste managé) : l'identité **est** le périmètre → les utilisateurs accèdent par
**navigateur** derrière le SSO. Ce fait oriente tout le cadrage (web-first, responsive, pas d'agent lourd).

## 4. Représentation (pouvoir / intérêt)

```mermaid
quadrantChart
    title Pouvoir vs Intérêt
    x-axis Faible intérêt --> Fort intérêt
    y-axis Faible pouvoir --> Fort pouvoir
    quadrant-1 Gérer de près
    quadrant-2 Satisfaire
    quadrant-3 Surveiller
    quadrant-4 Tenir informé
    Direction IS: [0.8, 0.9]
    RSSI: [0.85, 0.75]
    IT / Admin: [0.9, 0.55]
    Manager / Role owner: [0.6, 0.45]
    Employé: [0.75, 0.2]
    Auditeur: [0.5, 0.35]
    App owner: [0.55, 0.3]
```

## 5. Couverture de la compétence C1.1.1 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Acteurs identifiés (développeurs, architectes, administrateurs, clients, acteurs externes) | §2 (tableau complet) |
| Rôles et niveaux d'implication compris | §2 (colonnes *rôle* + *implication*) + §4 (pouvoir/intérêt) |
| Caractéristiques des futurs utilisateurs identifiées et détaillées | §3 (besoins, compétence, équipement, contraintes) |
