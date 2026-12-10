---
sidebar_position: 4
title: Traitement d'une anomalie
---

# Traitement d'une anomalie via l'intégration et le déploiement continus

> **Livrable Bloc 4 — issue `#30`.** Couvre **C4.2.2**. Critères de la grille : *le traitement de
> l'anomalie tire profit de l'intégration et du déploiement continus ; le correctif est décrit et résout
> l'anomalie.*

## 1. Le pipeline comme filet de sécurité du correctif

Toute correction de ktayl-IAM **passe par le pipeline** décrit au [Bloc 2](../bloc-2/ci-cd-protocol.md) :
la **CI** (`ci.yml`) rejoue `lint → build → test` à chaque *push*/PR, et le **déploiement** reconstruit
puis livre l'image. Un correctif n'atteint jamais `main` sans avoir re-validé l'ensemble des tests, ce
qui garantit qu'il **corrige sans régresser**.

```mermaid
flowchart LR
    BUG["Anomalie consignée\n(issue + fiche)"]
    BR["Branche de correction\n+ test de non-régression"]
    CI["CI ci.yml\nlint + build + test (rejoués)"]
    PR["PR sur main\n(revue)"]
    CD["Déploiement\nbuild image → registre → overlay dev"]
    BUG --> BR --> CI
    CI -->|vert| PR --> CD
    CI -->|rouge| BR
```

## 2. Correctif décrit — l'octroi non idempotent

On reprend l'anomalie `IGA-SYNC-DUP` [consignée](./consignation-anomalies.md) (double appartenance
Authentik).

| Étape | Action |
|---|---|
| **1. Reproduction** | la réconciliation rejouée créait une **seconde** appartenance pour un couple (utilisateur, groupe) déjà présent |
| **2. Correctif** | rendre la synchronisation **idempotente** : un **réconciliateur** calcule l'écart entre l'état désiré (grants gouvernés en base) et l'état réel (appartenances Authentik), puis **n'écrit que le delta** ; une appartenance déjà présente n'est pas réécrite |
| **3. Non-régression** | ajout d'un test protégeant l'invariant « un octroi = une appartenance » : la réconciliation rejouée sur un état conforme ne produit **aucune** écriture |
| **4. Validation CI** | `lint + build + test` rejoués sur la PR : le nouveau test **doit** passer, et aucun test existant ne doit casser |
| **5. Déploiement** | après fusion, le pipeline reconstruit l'image et la livre sur l'overlay dev ; `release-please` consigne le correctif au [journal des versions](./journal-versions.md) |

**Résultat :** l'anomalie est résolue (plus de doublon) **et** protégée contre la récidive (test de
non-régression exécuté à chaque exécution de la CI).

## 3. Ce que la CI/CD apporte au traitement

- **Reproductibilité** — le correctif est validé dans le même environnement que l'intégration (Node 22,
  mêmes dépendances) : « ça marche sur ma machine » ne suffit pas, la CI tranche.
- **Non-régression systématique** — lint + build + test rejoués bloquent un correctif qui casserait
  autre chose, **avant** la fusion.
- **Traçabilité** — issue → branche → PR → commit `fix(...)` → entrée de changelog : la chaîne du
  correctif est auditable de bout en bout.

## 4. Couverture de la compétence C4.2.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Le traitement tire profit de la CI/CD | §1 + §3 (pipeline rejoué, non-régression systématique) |
| Le correctif est décrit et résout l'anomalie | §2 (réconciliateur idempotent + test d'invariant) |
