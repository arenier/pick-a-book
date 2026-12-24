# Data model : enrichissement bibliographique

## Domaine (`libs/bibliography/domain`)

### `BookDetails` — ce que dit une notice complète

| Champ | Type | Règle |
|---|---|---|
| `genre` | `Genre?` | Code de la table officielle (research § 5), union fermée `GENRES` |
| `language`, `originalLanguage` | `string?` | Code court (`fr`, `en`) |
| `originalTitle` | `string?` | |
| `summary` | `{ text, source? }?` | Texte non vide, inchangé ; `source` telle que `330$2` |
| `edition` | `EditionDetails` | Peut être vide |
| `updatedOn` | `string?` | `AAAA-MM-JJ`, date de la notice (`801$c`) |

### `EditionDetails` — ce qui vaut pour l'édition de référence seulement (FR-004)

`publisher?`, `year?` (entier, 1400 à 2100), `pages?` (entier > 0), `format?`,
`collection?` `{ name, number? }`, `price?` `{ amount, currency: 'EUR' | 'FRF' }` (montant > 0),
`isbn?` (10 ou 13 chiffres, clé vérifiée).

Séparer `edition` dans le type empêche l'écran de mélanger les deux par inadvertance.

### `BookComplement` — jamais conservé (FR-011)

`summary` (80 caractères au moins, espaces de bord exclus), `coverUrl?` (`https`), `link` (`https`), `language?` (étiquette de langue).

### Ports

| Port | Méthode | Échec déclaré |
|---|---|---|
| `BookDetailsReaderPort` | `read(record: CatalogRecord): BookDetails` | aucun : un champ illisible est omis |
| `BibliographicCatalogPort` (étendu) | `findFull(id, signal)` → `CatalogRecord \| undefined` | `CatalogUnavailable` |
| `FullRecordRepositoryPort` | `find(id)`, `save(record)` | aucun : une base en panne rejette |
| `BookComplementPort` | `find(record, signal)` → volumes candidats | `ComplementUnavailable` |

Nouvelles erreurs : `BookNotConfirmed` (`book-not-confirmed`), `ComplementUnavailable`
(`complement-unavailable`, cause `unavailable`, `quota`, `refused` ou `invalid_response`, jamais rendue au
client).

## Application

- `GetBookDetailsUseCase.execute({ books, position })` → `Result<BookDetailsDto, …>` : retrouve la
  réconciliation, exige `confirmed`, complète la notice allégée si besoin, lit les champs.
- `GetBookComplementUseCase.execute({ books, position })` → `Result<BookComplementOutcome, …>` : `found`,
  `none` (sans clé, sans besoin, sans correspondance, ou notice complète inconnue) ou `unavailable` avec sa
  cause, que l'API journalise et que le client ne distingue pas.

`BookDetailsDto` ajoute `isComplete` (faux tant que seule une notice allégée est disponible) et
`recordUrl`.

## Stockage (`libs/bibliography/infrastructure`)

Une table nouvelle, une migration générée :

| `full_records` | | |
|---|---|---|
| `record_id` | text, clé primaire | ARK |
| `raw` | text, non nul | La notice UNIMARC telle que reçue |
| `fetched_at` | timestamptz, défaut `now()` | |

Pas de clé étrangère vers `reconciliation_candidates` : une notice y figure plusieurs fois. Rien de
Google Books n'a de table.

## Front (`features/reconciliation`)

`BookCardState` : `closed` · `loading { known }` · `failed { failure }` · `open { details, complement }`, où
`complement` vaut `not_needed` · `searching` · `none` · `found { … }`. `known` est la notice
incomplète d'une ouverture précédente, gardée à l'écran pendant qu'elle est redemandée.
