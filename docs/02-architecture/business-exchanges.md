# Échanges métier — ktayl Access Governance Platform (#17)

> **Artefact de conception (certification).** Adaptation de l'exercice *« Dessinez 5 échanges »* à
> **ktayl-IAM** — la plateforme de gouvernance des accès (IAM/IGA) **construite sur mesure** (NestJS +
> Next.js + PostgreSQL) **au-dessus d'Authentik** (l'IdP/annuaire/point d'application). Chaque échange
> décrit : **consommateur · capacité métier · ressource · information minimale · risque principal**, avec
> un **flux haut niveau** (vision métier) et un **flux bas niveau** (conception système réelle).
>
> Rappel du modèle ([solution-architecture](./solution-architecture.md)) : la plateforme **décide +
> enregistre** (système de référence « qui a quel rôle dans quelle app ») et **provisionne les groupes
> Authentik** ; **Authentik applique** au login. La plateforme n'est **pas** dans le chemin de requête.

## Légende des 5 champs (modèle d'un « échange »)

| Champ | Signification |
|---|---|
| **Consommateur** | l'acteur (humain ou organisation/système) qui sollicite la capacité |
| **Capacité métier** | le service métier rendu (pas le détail technique) |
| **Ressource** | l'objet gouverné / accédé (rôle, groupe Authentik, compte, référentiel) |
| **Information minimale** | le strict nécessaire transmis — moindre privilège + minimisation (RGPD) |
| **Risque principal** | la menace dominante de l'échange, et sa logique de maîtrise |

---

## Vue d'ensemble — diagramme de conteneurs (C4-C2) avec les 5 échanges

```mermaid
flowchart LR
    EMP([Collaborateur<br/>CLIENT])
    TECH([Technicien / Admin IT<br/>TECHNICIEN])
    PART([Partenaire externe<br/>PARTENAIRE])
    AUD([Auditeur / RSSI])
    HR[(SIRH — ERPNext HR)]

    subgraph IAM["ktayl-IAM — Access Governance Platform (construite sur mesure)"]
        UI[Admin UI<br/>Next.js]
        API[API NestJS<br/>workflow · PIM · certif · audit]
        SYNC[Authentik sync engine]
        SWEEP[Leaver / expiry sweep<br/>planifié]
        DB[(PostgreSQL<br/>app · role · assignment · request · audit)]
    end

    N8N[[n8n<br/>seam événementiel]]
    AK[[Authentik<br/>IdP · annuaire · application]]
    APPS[[Applications métier<br/>accès gaté par les groupes]]

    EMP   -- "E1 demande self-service → double approbation" --> UI
    TECH  -- "E2 activation PIM / JIT (fenêtre bornée)"      --> UI
    PART  -. "E3 onboarding externe (sponsor + Security)"    .-> UI
    AUD   -- "E4 campagne de certification"                  --> UI
    HR    -- "E5 événement JML (joiner/mover/leaver)"        --> N8N

    N8N --> API
    UI --> API
    API --> DB
    API --> SYNC
    SWEEP --> SYNC
    SYNC -- "écrit groupes + appartenances" --> AK
    API  -- "lit la hiérarchie manager"      --> HR
    AK   -- "au login, applique les groupes"  --> APPS
    EMP  -. "login SSO" .-> AK
    PART -. "login SSO" .-> AK
```

### Tableau de synthèse

| # | Échange | Consommateur | Capacité métier | Maturité |
|---|---|---|---|---|
| **E1** ⭐ | Demande d'accès self-service | Collaborateur *(client)* | Demande → **double approbation** → provisioning | ✅ Construit · live |
| **E2** ⭐ | Élévation de privilèges juste-à-temps (PIM) | Technicien / Admin IT *(technicien)* | Activation bornée d'un rôle privilégié | 🟡 Conçu (ADR-018, epic PIM) |
| **E3** ⭐ | Onboarding de collaborateur externe | Partenaire externe *(partenaire)* | Identité externe gouvernée (sponsor + Security) | ✅ Construit · live |
| **E4** | Certification / revue des accès | Auditeur / RSSI | Attestation périodique des accès | 🟡 Conçu (ADR / epic IGA-03) |
| **E5** | Provisioning du cycle de vie (JML) | SIRH → ktayl-IAM | Joiner / Mover / Leaver automatisé | ✅ Construit · live |

> ⭐ = les 3 cas **obligatoires** de l'exercice (technicien · client · partenaire).

---

## E1 — Demande d'accès self-service *(client)* — ✅ construit

### Fiche
| Champ | Valeur |
|---|---|
| **Consommateur** | Collaborateur (employé ktayl) |
| **Capacité métier** | Cycle de vie des accès — demande → **double approbation (manager + role owner)** → provisioning (ADR-007) |
| **Ressource** | Une habilitation = *rôle R dans l'application A* (mappée à un **groupe Authentik**) |
| **Information minimale** | Matricule + rôle + application + justification — **aucune autre donnée RH** |
| **Risque principal** | **Sur-attribution / violation SoD** → maîtrisé par le *four-eyes* (le demandeur ne peut pas s'auto-approuver ; self-manager/self-owner → réassigné à un suppléant) ; provisioning **uniquement après les deux approbations** |

### Flux haut niveau
```
[Collaborateur] --demande--> [ktayl-IAM: catalogue] --(manager + role owner)--> [double approbation] --> [provisioning Authentik] --> [accès au prochain login]
```

### Flux bas niveau
```mermaid
sequenceDiagram
    actor U as Collaborateur
    participant AK as Authentik (SSO)
    participant UI as Admin UI
    participant API as API (NestJS)
    participant DB as PostgreSQL
    participant HR as ERPNext HR
    actor MGR as Manager
    actor OWN as Role owner
    participant SYNC as Sync engine

    U->>AK: Login OIDC
    U->>UI: Demande rôle R dans app A (+ justification)
    UI->>API: POST request
    API->>DB: Crée la request (pending)
    API->>HR: Résout le manager (hiérarchie org)
    par Four-eyes (ordre indifférent)
        API->>MGR: Leg 1 — approbation manager
        API->>OWN: Leg 2 — approbation role owner
    end
    Note over API: SoD — pas d'auto-approbation
    MGR-->>API: Approuve
    OWN-->>API: Approuve
    API->>DB: Écrit l'assignment
    API->>SYNC: Provisionne
    SYNC->>AK: Ajoute U au groupe (A,R)
    Note over AK: Au prochain login, l'accès est appliqué
```

---

## E2 — Élévation de privilèges juste-à-temps (PIM) *(technicien)* — 🟡 conçu

> Capacité **conçue** (ADR-018 / epic PIM). À noter : l'élévation est **une appartenance Authentik bornée
> dans le temps**, pas un coffre de secrets — on reste fidèle au principe « Authentik applique ».

### Fiche
| Champ | Valeur |
|---|---|
| **Consommateur** | Technicien / administrateur IT (**éligible**, pas membre permanent) |
| **Capacité métier** | *Privileged Identity Management* — activation d'un rôle privilégié **pour une fenêtre bornée** (raison + approbation optionnelle + **MFA renforcé**) |
| **Ressource** | Un **rôle privilégié** (groupe Authentik) sur un système sensible (prod, admin) |
| **Information minimale** | Éligibilité + raison + durée demandée (+ step-up MFA) — **aucun droit permanent** |
| **Risque principal** | **Privilège permanent / admin compromis = clés du royaume** → maîtrisé par *éligible ≠ membre*, fenêtre bornée, MFA renforcé, **auto-expiry** (le *leaver sweep* retire l'appartenance), audit, et **détection de dérive** (une appartenance permanente à un rôle JIT = drift signalé) |

### Flux haut niveau
```
[Technicien éligible] --active (raison+durée)--> [ktayl-IAM: PIM] --(step-up MFA / appro.)--> [appartenance privilégiée bornée] --fenêtre expirée--> [révocation auto (sweep)]
```

### Flux bas niveau
```mermaid
sequenceDiagram
    actor T as Technicien (éligible)
    participant AK as Authentik (SSO + step-up MFA)
    participant UI as Admin UI
    participant API as API (NestJS — PIM)
    participant DB as PostgreSQL
    participant SYNC as Sync engine
    participant SWEEP as Expiry sweep

    T->>AK: Login + MFA renforcé
    T->>UI: Active le rôle privilégié R (raison + durée)
    UI->>API: POST activation
    API->>DB: Vérifie l'éligibilité (pas de droit permanent)
    opt Approbation requise
        API->>API: Attend l'approbation
    end
    API->>SYNC: Ajoute l'appartenance pour la fenêtre
    SYNC->>AK: Ajoute T au groupe privilégié
    Note over T,AK: Accès privilégié actif — fenêtre bornée
    SWEEP->>SYNC: À l'échéance, retire l'appartenance
    SYNC->>AK: Révoque l'accès privilégié
    Note over DB: Appartenance permanente à un rôle JIT = dérive signalée
```

---

## E3 — Onboarding de collaborateur externe *(partenaire)* — ✅ construit · live

### Fiche
| Champ | Valeur |
|---|---|
| **Consommateur** | Partenaire externe = **humain non-employé** (prestataire, courtier, auditeur externe, partenaire) |
| **Capacité métier** | Identité externe **gouvernée** (ADR-009) — **double validation sponsor (manager) + Security**, périmètre scopé, **expiry dur** |
| **Ressource** | Un compte **Authentik** + des **groupes scopés** (jamais de birthright-plus sur les apps métier) |
| **Information minimale** | nom/email + société (*null = freelance*) + matricule sponsor + justification + `groupRefs` scopés + `expiresAt` — **PII minimale, auditée** |
| **Risque principal** | **Accès orphelin** (le collaborateur survit à l'engagement) → maîtrisé par l'**expiry dur** (≤180 j, renouvellement obligatoire) + le **sentinel sponsor-Leaver** (si le sponsor part → flag/suspension) ; **sur-provisioning** → leg Security + scope strict |

### Flux haut niveau
```
[Admin IT] --dépose--> [ktayl-IAM] --valide sponsor ACTIF (ERPNext)--> [sponsor + Security] --> [provisioning scopé + invitation] --expiry/sponsor part--> [auto-suspension]
```

### Flux bas niveau
```mermaid
sequenceDiagram
    actor ADM as Technicien / Admin IT
    participant API as API (NestJS)
    participant HR as ERPNext HR
    actor SP as Sponsor (manager)
    actor SEC as Security
    participant SYNC as Sync engine
    participant AK as Authentik
    participant SWEEP as Expiry / Leaver sweep
    actor P as Partenaire externe

    ADM->>API: POST /collaborators/requests (nom, email, société|freelance, sponsor, purpose, groupRefs, expiresAt)
    API->>HR: Valide que le sponsor est un employé ACTIF
    par Four-eyes
        API->>SP: Leg sponsor (manager)
        API->>SEC: Leg Security (scope + durée)
    end
    SP-->>API: Approuve
    SEC-->>API: Approuve
    API->>SYNC: Provisionne (scopé)
    SYNC->>AK: Crée l'utilisateur + groupes scopés + invitation
    AK-->>P: Lien d'invitation (self-set credential)
    Note over API,SWEEP: expiresAt atteint → auto-suspension
    Note over SWEEP: Sponsor part (Leaver) → collaborateurs flaggés / suspendus
```

---

## E4 — Certification / revue des accès *(auditeur)* — 🟡 conçu

### Fiche
| Champ | Valeur |
|---|---|
| **Consommateur** | Auditeur / RSSI (et les réviseurs : managers / role owners) |
| **Capacité métier** | Certification / recertification périodique des accès (attestation) — epic IGA-03 |
| **Ressource** | Le référentiel des assignments (*who-has-what*) + le `audit_log` |
| **Information minimale** | La liste « qui a accès à quoi » par réviseur + décision certify/revoke — **lecture seule, aucun secret** |
| **Risque principal** | **Droits résiduels / comptes dormants non révoqués** → surface d'attaque + non-conformité (ACPR/RGPD) ; une révocation déclenche un **déprovisioning** Authentik |

### Flux haut niveau
```
[Calendrier 6–12 mois] --déclenche--> [ktayl-IAM: campagne] --> [réviseurs attestent] --non confirmé--> [révocation → déprovisioning] --> [rapport d'audit]
```

### Flux bas niveau
```mermaid
sequenceDiagram
    participant SCH as Planificateur (6–12 mois)
    participant API as API (NestJS)
    participant DB as PostgreSQL
    actor R as Réviseur (manager / role owner)
    participant SYNC as Sync engine
    participant AK as Authentik
    actor AUD as Auditeur / RSSI

    SCH->>API: Lance la campagne
    API->>DB: Génère les work items (qui-a-quoi)
    R->>API: Revoit chaque accès
    alt Toujours justifié
        R-->>API: Certifie (conserve)
    else Plus justifié
        R-->>API: Révoque
        API->>DB: Retire l'assignment
        API->>SYNC: Déprovisionne
        SYNC->>AK: Retire l'appartenance
    end
    API->>AUD: Rapport de campagne (preuve d'audit)
```

---

## E5 — Provisioning du cycle de vie (JML) — ✅ construit · live

### Fiche
| Champ | Valeur |
|---|---|
| **Consommateur** | **SIRH (ERPNext HR) → ktayl-IAM** — événementiel, machine-to-machine (via n8n, ADR-011/013) |
| **Capacité métier** | Provisioning automatisé du cycle de vie — **Joiner / Mover / Leaver** (le SIRH est la source autoritaire) |
| **Ressource** | Comptes + appartenances de groupes Authentik (+ les assignments en base) |
| **Information minimale** | Matricule canonique + type d'événement (join/move/leave) + poste → rôles dérivés ; **IAM ne réécrit jamais ERPNext** (ADR-009) |
| **Risque principal** | **Désynchronisation : *leaver* non désactivé → accès fantôme** → maîtrisé par le consumer Leaver (désactivation immédiate + révocation des sessions) + le *sweep* planifié (contrats CDD/fins d'engagement, ADR-014) |

### Flux haut niveau
```
[SIRH: événement RH] --n8n--> [ktayl-IAM: calcul des rôles] --> [Joiner: crée · Mover: recalcule · Leaver: désactive] --> [Authentik synchronisé partout]
```

### Flux bas niveau
```mermaid
sequenceDiagram
    participant HR as ERPNext HR
    participant N8N as n8n (seam événementiel)
    participant API as API (NestJS)
    participant DB as PostgreSQL
    participant SYNC as Sync engine
    participant AK as Authentik
    participant SWEEP as Leaver sweep

    HR->>N8N: Événement RH (joiner / mover / leaver)
    N8N->>API: Webhook signé (HMAC)
    API->>DB: Calcule les rôles (dérivés du poste)
    alt Joiner (arrivée)
        API->>SYNC: Crée l'identité + groupes
        SYNC->>AK: Compte + appartenances
    else Mover (mutation)
        API->>SYNC: Recalcule (ajoute / retire)
        SYNC->>AK: Met à jour les appartenances
    else Leaver (départ)
        API->>SWEEP: Déclenche la révocation
        SWEEP->>AK: Désactive le compte + révoque les sessions
    end
    Note over API,DB: Toute action est auditée (append-only)
```

---

## Annexe — autres échanges métier (non détaillés ici)

Pour montrer le panorama complet sans noyer le rendu, les échanges métier suivants existent mais ne sont
pas développés dans cet artefact :

| Échange | Consommateur | Capacité métier |
|---|---|---|
| Approbation / refus d'une demande | Manager / role owner | Valider le besoin d'accès (les *legs* du four-eyes) |
| Contrôle de séparation des tâches (SoD) | RSSI / gouvernance | Bloquer les cumuls de droits dangereux (IGA-05) |
| Gestion d'un compte technique / de service | Technicien / Admin IT | Identité machine gouvernée en four-eyes (IGA-06) |
| Reporting de conformité | DPO / ACPR | Extraire les preuves d'accès pour un audit |
| Accès conditionnel / risk-based | Collaborateur | Politique MFA/risque/géo orchestrée par Authentik (IGA-08, ADR-019) |
| Autorisation d'identité d'agent / workload | Agent IA / service | Client-credentials scopés, token court (IGA-09, ADR-020) |

Et les échanges **purement techniques** (plomberie, hors « métier ») : vérification de jeton (JWKS),
réconciliation d'annuaire, envoi de logs au SIEM.

---

## Références

[Solution Architecture](./solution-architecture.md) · [NFR](./nfr-register.md) ·
[Threat Model](./threat-model.md) · [ADR Log](./adr/000-index.md)
(ADR-007 dual-approval · ADR-009 external collaborators · ADR-014 engagement/leaver sweep ·
ADR-018 PIM) · [Access Role & Tier Model](../03-access-model/access-role-model.md) ·
[External Collaborator Onboarding](../04-capabilities/external-collaborator-onboarding.md).
