# Implementation Plan: Enrichissement bibliographique des livres confirmés

**Branch**: `004-bibliographic-enrichment` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-bibliographic-enrichment/spec.md`

## Summary

Un livre confirmé s'ouvre dans la liste sur une fiche tirée de sa notice BnF, déjà conservée. S'il manque
un résumé ou une couverture, Google Books est interrogé à ce moment-là et rien n'en est gardé.

- **Lire, ne pas recopier** : les champs sont extraits de la notice brute à chaque ouverture ; aucune
  table de champs (research § 2).
- **Compléter les notices allégées** (3 livres sur 84) à la première ouverture, par l'ARK, dans une table
  à part (research § 3).
- **Deux routes de lecture**, une par source : la fiche BnF n'attend jamais Google (research § 8).
- **Une seule règle de correspondance** : `matchBook` juge aussi les volumes de Google (research § 7).

**Livraison en trois PR** :

1. **API, fiche BnF** (US1, US2, US4 côté serveur) : extraction, complétion, route `details`.
2. **Écran de la fiche** (US1, US2, US4) : utilisable et livrable sans Google.
3. **Google Books** (US3), API et écran.

## Technical Context

**Language/Version**: TypeScript strict, Node.js 26.5.1 (`mise.toml`) ; React 19.

**Primary Dependencies**: aucune nouvelle. `fast-xml-parser` et `zod` lisent déjà les notices ;
`fetch` natif pour Google Books, sans SDK.

**Storage**: Postgres, une table (`full_records`), une migration générée.

**Testing**: Vitest. Extraction sur les notices déjà enregistrées (`bnf/fixtures`) et les valeurs de
research § 4 ; dépôt contre le Postgres du compose ; Google sur réponses écrites à la main ; routes en
vrai HTTP ; écran par rôle et nom accessible ; `terraform test` pour le secret.

**Target Platform**: API sur Cloud Run (`europe-west1`) ; navigateur mobile.

**Project Type**: application web, contextes et slice existants.

**Performance Goals**: fiche sous 1 s, notice complète en base (SC-002) ; bloc Google sous 3 s, abandonné
à 5 s (SC-003).

**Constraints**: rien de Google conservé (FR-011) ; 4 requêtes simultanées vers la BnF, réconciliations
comprises ; clé jamais dans une URL ; statuts de la spec 003 ni changés ni retardés (FR-009).

**Scale/Scope**: quelques fiches ouvertes par photo, 20 à 200 photos par mois.

**Design Brief**: [design-brief.md](design-brief.md), confirmé le 2026-12-24. Le plan suit : dépliage dans
la liste, la ligne entière est le bouton ; genre et résumé, bloc Google, puis édition de référence
précédée de son avertissement ; plusieurs fiches ouvertes ; une ligne d'attente discrète pour Google ;
aucun emplacement vide. Un composant entre dans `libs/shared/ui`, spec de contrat d'abord :
`DescriptionList`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe | Application |
|---|---|
| I. TDD | Chaque règle de lecture part d'une valeur réelle de research § 4, test rouge d'abord ; idem pour la complétion, les routes et l'écran. |
| II. Hexagonal | `BookDetails` et la correspondance dans `domain` ; séquence et repli dans `application` ; UNIMARC, SQL et Google dans `infrastructure`. L'orchestrateur d'`apps/api` lit l'envoi dans `recognition` et passe des DTO. |
| III. Typage prouvé | Genres et devises en unions fermées ; réponse Google et réponses de l'API prouvées par `zod` au back, par gardes au front ; `BookNotConfirmed` en `Err`. |
| IV. Outillage unique | Rien d'ajouté. |
| V. Langues | Libellés de genre et textes dans `features/reconciliation/i18n/{fr,en}.json` ; l'API rend des codes. |

**ADR** : l'ADR 0014 est appliqué, sa clause sur la conservation comprise (« le stockage de ces champs suit
leur règle »). Il prévoit aussi que l'affichage n'appelle aucune source : le complément à la demande en
est la conséquence directe, notée dans la rule `bibliography.md`. Pas d'ADR nouveau.

Aucune violation.

**Post-Phase 1 re-check** : `BibliographicCatalogPort` gagne une méthode, donc ses doubles et les adapters
`stub` et `offline` aussi (`fix-twins.md`). Aucune frontière nouvelle. Gate au vert.

## Project Structure

### Documentation (this feature)

```text
specs/004-bibliographic-enrichment/
├── spec.md, design-brief.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/book-card-api.md
├── checklists/requirements.md
└── tasks.md                    # /speckit-tasks, à venir
```

### Source Code (repository root)

```text
libs/bibliography/
├── domain/src/lib/             # book-details, genre, price, isbn, book-complement, ports, erreurs
├── application/src/lib/        # get-book-details, get-book-complement (use cases et DTO)
└── infrastructure/src/lib/
    ├── bnf/                    # book-details-reader (UNIMARC), findFull
    ├── drizzle/                # full_records, migration générée
    ├── google-books/           # adapter du complément (PR 3)
    └── stub/, offline/         # suivent le port
apps/api/src/
├── orchestration/              # use cases et contrôleur des deux routes, erreurs HTTP
├── bibliography/               # câblage
├── config/                     # GOOGLE_BOOKS_API_KEY, facultative (PR 3)
└── logging/                    # SENSITIVE_KEYS (PR 3)
apps/web/src/features/reconciliation/
├── api/, model/                # details, complement, gardes, états
├── ui/                         # ligne dépliable, fiche, bloc Google
└── i18n/
libs/shared/ui/                 # DescriptionList
infra/envs/prod/                # secret GOOGLE_BOOKS_API_KEY (PR 3)
```

**Structure Decision**: tout entre dans les projets existants. Aucune lib, aucun contexte nouveau.

## Risques et points ouverts

| Point | Effet si la réponse est défavorable | Quand le régler |
|---|---|---|
| Droit de réutiliser les **couvertures** de la BnF : aucune condition trouvée | On retire `coverUrl` ; Google la cherche alors plus souvent | Avant la PR 2 : question à la BnF |
| Résumés fournis par **Electre** (9 sur 16) | On ne garde que ceux de l'éditeur | Même question |
| **Quota** Google Books réel | Des blocs manquent en fin de journée, rien d'autre | À la création de la clé |
| **Logo** Google en mode sombre | Fond clair sous le logo | PR 3 |
| Le secret doit avoir une valeur pour que Cloud Run démarre | Documenter l'ordre : valeur d'abord, `apply` ensuite | PR 3 |
