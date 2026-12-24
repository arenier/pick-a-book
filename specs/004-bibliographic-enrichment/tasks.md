---

description: "Task list for the enrichment of confirmed books"
---

# Tasks: Enrichissement bibliographique des livres confirmés

**Input**: Design documents from `/specs/004-bibliographic-enrichment/`
**Prerequisites**: plan.md, spec.md, design-brief.md, research.md, data-model.md, contracts/book-card-api.md, quickstart.md

**Tests**: obligatoires (constitution, principe I). **Une tâche = un cycle rouge/vert/refactor** : la spec
nommée d'abord, vue rouge, puis le code minimal.

**Organization**: par user story, découpées en **trois PR** livrables séparément :

| PR | Phases | Contenu |
|---|---|---|
| **1. API** | 1 à 4 | Lecture de la notice, route `details` (US1), notices allégées (US4) |
| **2. Écran** | 5 et 6 | La fiche dépliée (US1, US4), l'édition de référence (US2) |
| **3. Google Books** | 7 et 8 | Le complément, API et écran (US3), finitions |

US4 passe avant l'écran parce que sa part est côté API. US2 est livrée avec l'écran d'US1, jamais après.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance non terminée)
- **[Story]** : US1 (fiche), US2 (édition de référence), US3 (Google Books), US4 (historique et
  notices allégées)

## Rappels valables pour toutes les tâches

- Pas de `as`, assertions strictes, jamais `vi.mock` ; `domain` et `application` ne jettent pas.
- Chemins courts : `DOM` = `libs/bibliography/domain/src/lib`, `APP` = `libs/bibliography/application/src`,
  `INF` = `libs/bibliography/infrastructure/src/lib`, `WEB` = `apps/web/src/features/reconciliation`.
- Un port modifié entraîne ses doubles et tous ses adapters dans la même tâche (`fix-twins.md`).
- Textes d'écran dans `WEB/i18n/{fr,en}.json`, les deux langues au même commit.

---

## Phase 1: Setup

- [X] T001 Enregistrer une réponse réelle de la BnF pour la notice complète d'un ARK connu
      (`bib.persistentid any "<ark>"`, `unimarcXchange`, 1 notice) dans
      `libs/bibliography/infrastructure/src/lib/bnf/fixtures/record-by-ark.xml` ; ajouter sa ligne de
      provenance datée à `fixtures/README.md` et son URL à `INF/testing/bnf-recordings.ts`

---

## Phase 2: Foundational (bloquant)

**But** : le vocabulaire de la fiche et la lecture d'une notice. Rien de visible.

- [X] T002 [P] `DOM/genre.ts` (+ spec) : `GENRES`, tableau `as const` des codes de la table officielle
      (research § 5, livres), et son type guard. **Rouge** : `803` reconnu ; `823`, `83`, `83 ` et `''`
      refusés
- [X] T003 [P] `DOM/isbn.ts` (+ spec) : `Isbn.of()` → `Result<Isbn, InvalidValue>`, « 10 ou 13 chiffres, clé
      vérifiée », tirets retirés, `X` final accepté en ISBN-10
- [X] T004 [P] `DOM/price.ts` (+ spec) : `Price.of({ amount, currency })`, « `currency: 'EUR' | 'FRF'`
      (montant > 0) »
- [X] T005 `DOM/book-details.ts` (+ spec) : `BookDetails` et `EditionDetails` de data-model.md, avec leurs
      contraintes : `year` « entier, 1400 à 2100 », `pages` « entier > 0 », `summary.text` « non vide,
      inchangé », `updatedOn` « `AAAA-MM-JJ` ». Un champ absent n'est pas une clé
- [X] T006 `DOM/book-details-reader.port.ts` : `BookDetailsReaderPort` et son jeton ; compléter
      `DOM/ports.spec.ts` ; exporter depuis `libs/bibliography/domain/src/index.ts`
- [X] T007 [P] `INF/bnf/edition-values.ts` (+ spec) : fonctions pures `yearIn`, `pagesIn`, `formatIn`,
      `priceIn`. **Rouge**, une ligne par valeur de research § 4 : `DL 2010`, `impr. 2007`, `01/10/2026` ;
      `1 vol. (557 p.)`, `XIII-386 p.` → 386, `In-8° (21 cm), 379 p.` → 379, deux nombres → omis ;
      `16,95 EUR`, `42 F`, `75 fr.`, `Prix : 95 F : 14,50 EUR` → 14,50 EUR, deux montants d'une même
      devise → omis
- [X] T008 [P] `INF/bnf/language-codes.ts` (+ spec) : ISO 639-2/B vers code court (`fre` → `fr`, `ger` →
      `de`) ; code inconnu → omis
- [X] T009 `INF/bnf/bnf-book-details-reader.adapter.ts` (+ spec) : lit une notice UNIMARC brute selon les
      zones de research § 1, sans jamais échouer. Partager le parseur de `INF/bnf/sru-response.ts` plutôt
      que le recopier. **Rouge**, sur `fixtures/pennac-ferrandez.xml` : résumé avec sa source `330$2`,
      genre `809`, prix 9,95 EUR, 115 pages, 21 cm, date `801$c` ; notice sans résumé ni prix → champs
      absents ; plusieurs ISBN distincts → omis ; notice Dublin Core → éditeur et collection seulement

**Checkpoint** : une notice enregistrée donne une `BookDetails` complète.

---

## Phase 3: User Story 1 - En savoir plus sur un livre confirmé, côté API (Priority: P1) 🎯 MVP

**Goal** : `GET /shelf-photos/{id}/books/{position}/details` répond depuis la base.

**Independent Test** : quickstart § 1, avec `curl`.

- [X] T010 [P] [US1] `DOM/book-not-confirmed.error.ts` : `kind = 'book-not-confirmed'` ; compléter
      `DOM/errors.spec.ts`
- [X] T011 [US1] `APP/lib/get-book-details.use-case.ts` et `APP/lib/book-details.dto.ts` (+ spec), doubles en
      mémoire. **Rouge** : livre confirmé → champs de sa notice, `recordUrl`, `isComplete: true` ; ambigu
      levé par l'utilisateur → notice choisie ; ambigu, non trouvé, non vérifié, jamais cherché →
      `BookNotConfirmed` ; position hors de la liste → erreur de livre inconnu ; notice allégée →
      `isComplete: false`
- [X] T012 [US1] Réutiliser `BookReconciliationNotFound` pour la position inconnue, ou dire en commentaire de
      `APP/lib/get-book-details.use-case.ts` pourquoi une autre erreur est nécessaire
- [X] T013 [US1] `apps/api/src/orchestration/get-shelf-photo-book-details.use-case.ts` (+ spec) : lit
      l'envoi par `detectedBooksOf`, puis délègue ; aucune règle propre
- [X] T014 [US1] `apps/api/src/orchestration/shelf-photo-book.controller.ts` et
      `shelf-photo-book.details.http.spec.ts`, en vrai HTTP. **Rouge**, une spec par ligne du contrat § 1 et
      de ses échecs communs : 200 champ par champ, champs inconnus absents, 400, 404 (envoi inconnu, autre
      propriétaire, position hors liste), 409 `SCAN_NOT_COMPLETED`, 409 `BOOK_NOT_CONFIRMED`. Étendre le
      `switch` de `orchestration-http-error.ts` (+ spec)
- [X] T015 [US1] Câbler le lecteur et les use cases dans `apps/api/src/bibliography/bibliography.module.ts` et
      `apps/api/src/orchestration/orchestration.module.ts` (+ specs de module) ; donner au catalogue `stub`
      des notices UNIMARC lisibles (`INF/stub/stub-bibliographic-catalog.adapter.ts`) : une complète, une
      sans prix ni résumé

**Checkpoint** : quickstart § 1 passe en `curl`.

---

## Phase 4: User Story 4 - Retrouver les fiches chez soi, côté API (Priority: P2)

**Goal** : les notices allégées se complètent à la première ouverture ; les envois passés marchent comme les
récents.

**Independent Test** : quickstart § 2.

- [X] T016 [US4] Étendre `DOM/bibliographic-catalog.port.ts` de `findFull(id, signal)` →
      `Promise<Result<CatalogRecord | undefined, CatalogUnavailable>>`, et tous ceux qui l'implémentent :
      `INF/stub/`, `INF/offline/`, `APP/testing/scripted-bibliographic-catalog.ts`,
      `apps/api/src/orchestration/testing/{counting-catalog,catalog-held-until-asked-twice}.ts`
- [X] T017 [US4] `findFull` dans `INF/bnf/bnf-sru-catalog.adapter.ts` et son URL dans `INF/bnf/sru-request.ts`
      (+ specs). **Rouge** : la notice de T001 ; aucune notice → `undefined` ; panne → `unavailable` ; une
      notice d'un autre ARK → `invalid_response`
- [X] T018 [P] [US4] `DOM/full-record-repository.port.ts` et son double en mémoire
      `APP/testing/in-memory-full-record-repository.ts` (+ spec)
- [X] T019 [US4] Table `full_records` de data-model.md dans `INF/drizzle/schema.ts`, migration par
      `yarn db:generate`, et `INF/drizzle-full-record-repository.adapter.ts` (+ spec contre Postgres).
      **Rouge** : relire ce qu'on a gardé ; deux écritures simultanées du même ARK → une ligne, aucune erreur
- [X] T020 [US4] Sortir `RequestSlots` de `ReconcileDetectedBooksUseCase` : construit dans
      `bibliography.module.ts` et injecté aux deux use cases. **Rouge** : 4 requêtes au plus, réconciliation
      et complétion ensemble
- [X] T021 [US4] Compléter la notice dans `APP/lib/get-book-details.use-case.ts` (+ spec, faux timers).
      **Rouge** : notice allégée → une demande, conservée, `isComplete: true` ; seconde ouverture → aucune
      demande ; panne, ou plus de **4 s** → `isComplete: false`, rien de conservé, statut inchangé ;
      ouverture suivante → nouvelle demande
- [X] T022 [US4] Spec HTTP, dans `apps/api/src/orchestration/shelf-photo-book.details.http.spec.ts` : catalogue
      injoignable et notice complète en base → 200 entier (US4, scénario 2) ; notice allégée du `stub` →
      complétée une seule fois

**Checkpoint, PR 1** : `yarn check` vert ; quickstart § 1 et § 2 en `curl`. Tenir à jour
`libs/bibliography/{application,infrastructure}/README.md`.

---

## Phase 5: User Story 1 et 4 - La fiche à l'écran (Priority: P1)

**Goal** : ouvrir un livre confirmé sous sa ligne, sur l'écran de résultat et dans l'historique.

**Independent Test** : quickstart § 1 dans le navigateur.

- [X] T023 [P] [US1] `libs/shared/ui/src/components/description-list.tsx` (+ spec de contrat d'abord) : `<dl>`,
      paires libellé et valeur, parties en exports plats, valeurs longues qui reviennent à la ligne
- [X] T024 [P] [US1] `WEB/model/book-details.ts` (+ spec) : types et gardes de la réponse du contrat § 1, tout ou
      rien ; un genre inconnu refuse la réponse
- [X] T025 [US1] `WEB/api/book-details-api.ts` (+ spec) : `fetch` et `timeout` injectés, **10 s** demandées ;
      échecs `offline`, `rate_limited`, `unexpected`. Sortir la fonction `ask` commune de
      `WEB/api/reconciliation-api.ts` vers `WEB/api/http.ts`
- [X] T026 [US1] `WEB/ui/use-book-card.ts` (prouvé par la spec de la ligne, `confirmed-book.spec.tsx`) : états `closed`, `loading`, `failed`, `open` de
      data-model.md ; une réponse arrivée après la fermeture est ignorée ; rouvrir réaffiche la notice sans
      la redemander, sauf si elle était incomplète
- [X] T027 [US1] Textes de la fiche dans `WEB/i18n/{fr,en}.json` : libellés de T002 (ceux de la BnF en
      français), attente, notice incomplète, notice très pauvre, source, échecs. Passe
      `/impeccable clarify` sur la phrase de l'édition de référence et celle du prix
- [X] T028 [US1] `WEB/ui/book-card.tsx` (+ spec) : genre, langue et titre d'origine, puis résumé avec sa source
      et son `lang`, puis source et lien. **Rouge** : chaque absence ne laisse aucun libellé ; notice
      incomplète → la phrase, sans alerte ; `Intl.DisplayNames` pour les langues
- [X] T029 [US1] `WEB/ui/reconciled-book-row.tsx` et `WEB/ui/confirmed-book.tsx` (+ spec) : pour un livre confirmé, titre, auteurs et statut
      forment un `<button aria-expanded>` avec chevron ; « Lu sur la tranche » reste dehors ; les autres
      statuts sont inchangés ; deux fiches ouvertes à la fois ; « Refermer » en bas rend le focus à la
      ligne ; échec → `Alert` avec « Réessayer »
- [X] T030 [US4] Spec du shell `apps/web/src/app/app.book-card.spec.tsx` : la fiche s'ouvre depuis l'écran de
      résultat et depuis le détail d'un envoi, avec le même contenu

---

## Phase 6: User Story 2 - Ne pas prendre une édition pour une autre (Priority: P1)

**Goal** : ce qui dépend de l'édition est présenté à part, avec son avertissement.

**Independent Test** : ouvrir une fiche et vérifier que l'avertissement précède toute valeur d'édition.

- [X] T031 [US2] `WEB/ui/edition-section.tsx` (+ spec) : intitulé « Édition de référence », l'avertissement
      **avant** les valeurs, puis la `DescriptionList`. **Rouge** : `edition` vide → pas de section ; prix
      présenté comme neuf à la parution ; `FRF` → « 42 F », jamais converti
- [X] T032 [US2] Formats selon la langue dans `WEB/ui/edition-section.tsx` : prix, nombre de pages au pluriel
      i18next (`_one`, `_many`, `_other` en français)

**Checkpoint, PR 2** : `/impeccable audit` sur la fiche, `translations-auditor`, 360 px, texte à 200 %, clair
et sombre. La fiche est livrable sans Google.

---

## Phase 7: User Story 3 - Lire un résumé quand la BnF n'en a pas (Priority: P2)

**Goal** : le bloc Google Books, à la demande, sans rien conserver.

**Independent Test** : quickstart § 3 et § 4.

### API

- [X] T033 [P] [US3] `DOM/book-complement.ts`, `DOM/complement-unavailable.error.ts` et
      `DOM/book-complement.port.ts` (+ specs), avec les contraintes de data-model.md : « `summary` (80
      caractères au moins), `coverUrl?` (`https`), `link` (`https`) »
- [X] T034 [US3] `DOM/match-complement.ts` (+ spec) : juge les volumes par `matchBook`, la notice BnF tenant
      lieu de catalogue. **Rouge** : même titre et auteur → retenu ; autre auteur, autre tome, rapprochement
      partiel → aucun ; volume sans résumé → écarté
- [X] T035 [P] [US3] Réponses Google **écrites à la main, avec un livre inventé**, dans
      `libs/bibliography/infrastructure/src/lib/google-books/fixtures/`, et leur `README.md`
- [X] T036 [US3] `INF/google-books/google-books-complement.adapter.ts` (+ spec), selon research § 7. **Rouge** :
      clé dans l'en-tête `X-Goog-Api-Key`, absente de l'URL ; texte libre, 20 volumes, champs réduits ; mise
      en forme HTML rendue en texte brut sans perte de mots ; image en `http` passée en `https` ; 429, 5xx,
      hors contrat, délai → `ComplementUnavailable`
- [X] T037 [US3] `APP/lib/get-book-complement.use-case.ts` (+ spec). **Rouge** : résumé BnF présent → `null`
      sans appeler Google ; pas de clé → `null` ; **5 s** dépassées → `null` ; rien n'est écrit dans aucun
      dépôt
- [X] T038 [US3] `GOOGLE_BOOKS_API_KEY` facultative : `apps/api/src/config/environment.ts` (+ spec),
      `.env.example`, `docker-compose.yml`, `SENSITIVE_KEYS` de `apps/api/src/logging/redact-sensitive.ts`
      (+ spec). Une valeur vide vaut une absence
- [X] T039 [US3] Route `complement` dans `apps/api/src/orchestration/shelf-photo-book.controller.ts` et
      `shelf-photo-book.complement.http.spec.ts` : 200, 204 pour chaque cas du contrat § 2,
      `Cache-Control: no-store` sur les deux ; aucun extrait du résumé dans les logs capturés
- [X] T040 [P] [US3] Secret `GOOGLE_BOOKS_API_KEY` dans `infra/envs/prod/main.tf`, assertion d'abord dans
      `infra/envs/prod/tests/prod.tftest.hcl` ; écrire dans `infra/README.md` l'ordre à suivre : créer le
      secret, lui donner une valeur, puis l'attacher à l'API (`google_books_key_has_value`)

### Écran

- [X] T041 [P] [US3] `WEB/model/book-complement.ts` et `WEB/api/book-complement-api.ts` (+ specs) : 204 et tout
      échec → `none` ; **8 s** demandées ; liens et images en `https` seulement
- [X] T042 [US3] Étendre `WEB/ui/use-book-card.ts` : `complement` vaut `not_needed`, `searching`, `none` ou
      `found`. **Rouge** : Google demandé seulement sans résumé BnF ; redemandé à chaque réouverture ; la
      réponse d'une fiche refermée est ignorée
- [X] T043 [US3] `WEB/ui/google-books-block.tsx` (+ spec) : « Recherche d'un résumé… » dans un `<output>`, puis
      résumé entier, couverture décorative (`referrerPolicy="no-referrer"`) qui se retire si elle échoue,
      logo officiel servi par l'application, lien « Voir sur Google Books ». Rien quand `none`

---

## Phase 8: Polish

- [x] T044 [P] Mettre à jour `apps/web/PRODUCT.md` (« Livré »), `apps/web/DESIGN.md` et son sidecar par
      `/impeccable document`, `libs/bibliography/*/README.md`
- [x] T045 Mesurer SC-001 avec l'extraction livrée, et le consigner dans
      `specs/004-bibliographic-enrichment/research.md`
- [x] T046 Contrôle manuel de 40 blocs Google (SC-004) et recherche d'un résumé dans un `pg_dump` et les logs
      (SC-005) ; « Paroles » de Prévert rouvert dix fois en production, pour savoir si 20 volumes suffisent
      (research § 7) ; résultat dans `specs/004-bibliographic-enrichment/research.md`
- [ ] T047 Vérifier sur un iPhone que le texte lu ne saute pas à l'arrivée du bloc ; sinon, ouvrir une fiche dans
      `docs/tech-debt/`. Reporté, faute d'iPhone :
      [`verifications-hors-ci.md`](../../docs/tech-debt/verifications-hors-ci.md)

**Checkpoint, PR 3** : `/impeccable audit` sur le bloc, `config-sync-auditor` et `infra-checker` verts.

---

## Dependencies & Execution Order

- Phase 2 bloque tout. T005 attend T002 à T004 ; T009 attend T005 à T008.
- **US1 API** (3) → **US4 API** (4) → **écran** (5, 6) → **US3** (7) → finitions (8).
- US3 côté API (T033 à T040) ne dépend que de la phase 3 : elle peut avancer pendant l'écran.
- T042 attend T026 ; T043 attend T028.

### Parallel Opportunities

- Phase 2 : T002, T003, T004, T007, T008.
- PR 2 : T023 et T024.
- PR 3 : T033 et T035, puis T040 et T041.

## Implementation Strategy

1. **MVP** : phases 1 à 3, puis 5 et 6. La fiche BnF s'affiche pour les 96 % de livres dont la notice est
   complète.
2. **PR 1** y ajoute les notices allégées avant l'écran, pour ne pas livrer un état « incomplète » qui ne se
   répare pas.
3. **PR 3** en dernier : elle demande une clé, un quota et des contrôles à la main.
