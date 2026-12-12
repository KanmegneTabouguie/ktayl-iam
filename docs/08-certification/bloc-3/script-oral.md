---
sidebar_position: 8
title: Script oral & plan de soutenance (+ démo)
---

# Script oral de la soutenance Bloc 3 (45') + démonstration

> **Artefact Bloc 3 — issue `#75`.** Fil narratif de la soutenance **orale + démonstration live**. Il
> accompagne le **deck** (`certificationdoc/Deck-Bloc3-ktayl-iam.pptx`, **en pause** — à assembler quand le
> dev sera complet). Durée cible : **~20' présentation de la gestion de projet + ~10' démo live + ~15'
> échange** avec le jury.

## 1. Déroulé minuté

| # | Séquence | Durée | Compétence | Message clé |
|---|---|:--:|:--:|---|
| 1 | Introduction | 1' | — | le projet + mon rôle de pilote |
| 2 | Méthodologie | 3' | **C3.1 ⛔** | BMAD / Agile itératif, pourquoi + bénéfices |
| 3 | Planning + RACI | 4' | **C3.1 ⛔** | 4 sprints, phases étude→restitution, affectation par compétences, handicap |
| 4 | Pilotage & tableaux de bord | 4' | **C3.2.1 ⛔** | GitHub Project, indicateurs, delivered vs planned |
| 5 | Un arbitrage | 3' | C3.2.2 | NATS vs webhook : problème → options → décision |
| 6 | Management & compétences | 3' | C3.3.1/2 | styles, outils collaboratifs, plan de montée en compétences |
| 7 | Comptes rendus & validation | 2' | C3.4.1 | rétrospectives = comptes rendus + points de validation |
| 8 | **Démonstration live** | 10' | **C3.4.2 ⛔** | le four-eyes de bout en bout (cf. [demonstration](./demonstration.md)) |
| 9 | Conclusion & validation | 1' | — | bilan + demande de validation |
| — | Échange avec le jury | 15' | — | banque de questions (§3) |

## 2. Script (par séquence)

**1 — Introduction.** « Je vous présente la **gestion de projet** de ktayl-IAM, la plateforme de
gouvernance des accès, puis j'en ferai une **démonstration live**. J'ai tenu le rôle d'**Expert
développeur** : j'ai cadré, planifié, piloté et livré ce produit. »

**2 — Méthodologie (⛔).** « J'ai conduit le projet en **Agile itératif** (méthode BMAD) : des **tranches
courtes** — un socle, puis le multi-utilisateur, puis le cycle de vie, puis les comptes de service —
chacune cadrée, développée, testée et **close par une rétrospective basée sur preuves**. Bénéfice : livrer
vite une tranche utile et **corriger le tir à chaque itération**, plutôt que tout figer en amont. »

**3 — Planning + RACI (⛔).** « Le planning se lit en **4 sprints** baseline plus le cadrage, découpés en
phases d'**étude, conception, réalisation et restitution** — puis **prolongé en itérations** (IGA-05/08/09…)
au-delà du plan initial, ce qui est le propre de l'Agile (livrer par tranches). Les tâches sont affectées **par compétence** via une
**matrice RACI** instanciée sur les 15 rôles de gouvernance. Le travail est **web-first**, ce qui facilite
les **aménagements** (handicap, distance). Points de vigilance : dépendances amont et périmètre à tenir. »

**4 — Pilotage (⛔).** « Je pilote avec le **GitHub Project** : chaque story et chaque livrable est une
issue reliée à sa PR. Les indicateurs sont **mesurables** — avancement, délais, coûts, risques. Voici un
tableau de bord **réel** : au sprint v3, le **MVP est livré à 100 % et en production**, le reste **différé
comme le plan l'avait prévu** — preuves à l'appui : 98 tests verts, promotion prod tracée. »

**5 — Arbitrage.** « Un exemple d'arbitrage : l'entrée des événements RH. Le plan recommandait un
**webhook** ; le risque était un intake **fragile** → des accès orphelins. J'ai comparé les options et
retenu **NATS** (bus déjà en place, livraison durable et rejouable native, événements signés). Décision
**argumentée et prouvée**. »

**6 — Management & compétences.** « Projet mené en solo : j'ai **incarné les rôles techniques** et
coordonné les parties prenantes. J'ai mobilisé les **quatre styles** selon la situation — directif sur le
non-négociable (le four-eyes), participatif sur la conception (les ADR). Les **outils collaboratifs**
(GitHub, ADR, doc, système de continuité) garantissent qu'aucune décision ne vit dans une seule tête. Le
projet a aussi été mon **plan de montée en compétences** (sécurité / IGA surtout). »

**7 — Comptes rendus & validation.** « Chaque sprint se clôt par une **rétrospective** — un compte rendu
clair : livré vs prévu, pourquoi, preuves, actions. Ce sont mes **points de validation**, organisés en
séquence pour le suivi qualité. »

**8 — Démonstration live (⛔).** → dérouler le [script de démonstration](./demonstration.md) : demande →
double validation → accès appliqué → audit. Clôturer par la **phrase de validation**.

**9 — Conclusion.** « Un projet **planifié, piloté avec des indicateurs réels, documenté et livré en
production** — et un logiciel **utilisable** que vous venez de voir. Je sollicite votre validation. Merci. »

## 3. Banque de questions anticipées (les 15')

| Question probable du jury | Réponse préparée |
|---|---|
| Pourquoi l'Agile et pas le cycle en V ? | Le besoin se découvrait par tranches ; l'itératif réduit le risque de se tromper longtemps et donne du feedback à chaque sprint. |
| Comment pilotez-vous les coûts en solo ? | La charge (j/h) par story vs réelle ; l'écart est un indicateur suivi (≤ 20 %) ; pas de licence ni d'infra nouvelle. |
| Un projet solo, quel intérêt de parler d'équipe ? | Je coordonne 15 **rôles** de gouvernance que j'incarne + 2 parties prenantes réelles (commanditaire, RSSI) ; le RACI structure l'affectation. |
| Qu'avez-vous appris de la rétro v3 ? | 3 deltas assumés (NATS, groupe-birthright, départ daté) + 5 actions ; la discipline « remettre en cause avec preuves » a évité une solution fragile. |
| Comment garantissez-vous la validation du client ? | Des points de validation organisés (gate, revue PR, QA live, rétro) + une démo qui aboutit explicitement à une validation. |
| Que feriez-vous différemment ? | Ajouter plus tôt les tests d'intégration L2/L3 du module cycle de vie (action de la rétro) ; time-boxer davantage les arbitrages. |
| Et si la démo plante ? | Jeu de données préparé + plan B (captures du parcours) ; je ne reste jamais bloqué. |

## 4. Checklist de répétition

- [ ] Tenir **~30'** (présentation + démo) + 15' d'échange.
- [ ] Vérifier les **3 éliminatoires** : C3.1 (séq. 2-3), C3.2.1 (séq. 4), C3.4.2 (séq. 8, la démo).
- [ ] **Répéter la démo** sur l'environnement live (jeu de données prêt, plan B testé).
- [ ] Préparer les tableaux de bord réels (delivered vs planned, preuves) en grand pour le jury.
