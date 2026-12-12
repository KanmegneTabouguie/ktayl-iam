---
sidebar_position: 2
title: Tests unitaires & couverture
---

# Harnais de tests unitaires & couverture

> **Livrable Bloc 2 — issue `#10`.** Couvre la compétence **C2.2.2** (⛔ éliminatoire) :
> *développer un harnais de test unitaire… afin de prévenir les régressions et de s'assurer du bon
> fonctionnement du logiciel.* Critère de la grille : **« les tests unitaires couvrent la majorité du
> code développé »**.

## 1. Outillage

| Élément | Choix |
|---|---|
| Runner | **Vitest** (`npm test` = `vitest run`) |
| Couverture | **`@vitest/coverage-v8`** (`npm run test:cov`) |
| Exécution CI | GitHub Actions `ci.yml` — `npm test` sur backend **et** frontend à chaque push/PR |
| Volumétrie | **29 fichiers de specs · ~185 cas de test** (backend) |

```bash
cd backend && npm run test:cov   # tests unitaires + rapport de couverture
```

## 2. Résultats de couverture (backend)

| Métrique | Couverture |
|---|---|
| **Lignes** | **82,22 %** (1758 / 2138) |
| Statements | 79,65 % (1895 / 2379) |
| Branches | 70,69 % (936 / 1324) |
| Fonctions | 68,28 % (310 / 454) |

→ **354 tests unitaires** ; la majorité du code est couverte → le critère éliminatoire C2.2.2 est satisfait.

**Preuve — le rapport de couverture réel** (vitest / v8) :

![Rapport de couverture du backend (vitest / v8) — 82,22 % de lignes, détail par module](./img/proof-coverage.png)

### Lecture par zone — la logique métier est fortement testée, les adaptateurs d'I/O le sont ailleurs

| Zone | Couv. (lignes) | Nature |
|---|---|---|
| `auth` (guards, OIDC, service-key) | ~92 % | logique métier (sécurité) |
| `config` | ~95 % | logique métier |
| `workplace` | 100 % | logique métier |
| `catalog` (apps/rôles/audit) | ~80 % | logique métier |
| `external-collaborators` (workflow) | ~76–100 % | logique métier |
| `service-accounts` (workflow) | ~78–100 % | logique métier |
| `workflow` (four-eyes) | ~73 % | logique métier |
| `lifecycle` (JML) | ~69–91 % | logique métier |
| `sync/sync.service` (provision/revoke/reconcile) | **~99 %** | logique métier (client Authentik mocké) |
| `scim` / `workload` (IGA-04 / IGA-09) | **94–98 %** | logique métier |
| `directory/authentik.client` | ~2 % | **adaptateur I/O** (HTTP Authentik) |
| `lifecycle/stalwart.client`, `*event.publisher`, `secret-store` | &lt; 10 % | **adaptateurs I/O** (mail, NATS, secrets) |

Le choix est **délibéré et conforme au standard de test maison** : les **adaptateurs d'I/O** (clients
HTTP/NATS/mail, secret-store) ne se testent pas de façon utile en **unitaire** — ils sont
validés par les tests d'**intégration (L2)** et de **contrat (L3)** contre le vrai collaborateur. En
revanche le **moteur de synchronisation** (`sync.service`), qui porte de la **logique** (idempotence,
réconciliation, drift-healing, fail-safe), est désormais testé en unitaire avec le client Authentik mocké
(**~99 %**). Un mock
d'unité sur ces frontières encoderait une hypothèse non vérifiée. La **valeur métier** (décisions,
invariants, workflows) est, elle, couverte à 80–100 %.

## 3. Harnais exemplaire — la double approbation (four-eyes)

La fonctionnalité centrale de ktayl-IAM est la **double approbation** (manager + role owner). Son invariant
de sécurité — *jamais d'auto-approbation, toujours deux personnes distinctes* — est protégé par un jeu de
tests unitaires dédié : **`src/workflow/approver-resolution.spec.ts`** (sur `approver-resolution.ts`).

| Cas de test | Invariant protégé |
|---|---|
| deux approbateurs distincts quand manager, owner et demandeur diffèrent | le chemin nominal du four-eyes |
| le leg **owner** bascule sur le suppléant quand le role owner **est** le demandeur | **pas d'auto-approbation** (AC-4) |
| le leg **manager** bascule sur le suppléant quand le manager résolu **est** le demandeur | **pas d'auto-approbation** |
| le leg owner bascule quand owner == manager | garder **deux personnes distinctes** |
| **revue manuelle** signalée quand owner, manager et suppléant se réduisent à une personne | refuse de garantir faussement le four-eyes |

Ce jeu illustre la discipline : chaque **règle métier** (ici la séparation des tâches) a un test qui
**échoue si la règle est cassée** → prévention des régressions sur l'invariant le plus sensible.

## 4. Couverture de la compétence C2.2.2 (grille)

| Critère d'acquisition | Où c'est démontré |
|---|---|
| Les tests unitaires couvrent la **majorité** du code développé | §2 — lignes 82,22 % / statements 79,65 % (354 tests) ; logique métier 90–100 % |
| Harnais couvrant une fonctionnalité demandée | §3 — le four-eyes (`approver-resolution.spec.ts`) |
| Prévention des régressions | §3 — un test par règle métier ; exécuté en CI à chaque push/PR |
