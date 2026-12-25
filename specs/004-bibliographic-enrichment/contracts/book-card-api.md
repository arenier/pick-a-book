# Contrat : fiche d'un livre confirmé

Deux lectures sous la ressource des specs 001 à 003. `{id}` est l'envoi, `{position}` la place du livre
dans la liste. Elles ne concernent que les envois du propriétaire. L'API ne rend aucun texte à elle
(ADR 0011) : des codes, et des contenus de catalogue. Palier de lecture de la limite par source.

## 1. `GET /shelf-photos/{id}/books/{position}/details`

### 200

```json
{
  "isComplete": true,
  "recordUrl": "https://catalogue.bnf.fr/ark:/12148/cb00000000x",
  "updatedOn": "2021-10-11",
  "genre": "803",
  "language": "fr",
  "originalLanguage": "en",
  "originalTitle": "An Invented Title",
  "summary": { "text": "…", "source": "éditeur" },
  "edition": {
    "publisher": "Éditeur inventé",
    "year": 2010,
    "pages": 272,
    "format": "20 cm",
    "collection": { "name": "Collection inventée", "number": "12" },
    "price": { "amount": 14.95, "currency": "EUR" },
    "isbn": "9782000000006"
  }
}
```

- Tout champ inconnu est **absent**, jamais `null` ni `""`. `edition` est toujours présent, parfois `{}`.
- `isComplete: false` : la BnF n'a pas rendu la notice complète. La réponse porte ce qui est connu, et la
  demande sera refaite au prochain appel. C'est un 200 (FR-008).
- `currency` vaut `EUR` ou `FRF`.
- Durée : 5 s au plus quand la notice est à compléter, immédiate sinon.

## 2. `GET /shelf-photos/{id}/books/{position}/complement`

### 200

```json
{ "summary": "…", "coverUrl": "https://…", "link": "https://books.google.com/…", "language": "fr" }
```

`summary` est toujours présent : du texte brut, à afficher comme tel. `coverUrl` est absent quand Google n'a
pas de couverture, `language` (étiquette de langue du volume) quand il ne la donne pas.

### 204

Pas de complément : la notice BnF a déjà un résumé, aucune clé configurée, Google muet, en erreur ou à court de quota,
ou aucun volume qui corresponde et porte un résumé. Le client ne distingue pas ces cas (FR-015).

Les deux réponses portent `Cache-Control: private, no-store`, comme toute réponse de l'API (spec 005).

## Échecs communs

| Statut | `code` | Cas |
|---|---|---|
| 400 | | `position` qui n'est pas un entier ≥ 0 |
| 404 | | Envoi inconnu ou d'un autre propriétaire, ou position hors de la liste |
| 409 | `SCAN_NOT_COMPLETED` | L'analyse n'a pas abouti |
| 409 | `BOOK_NOT_CONFIRMED` | Le livre n'est pas confirmé |
| 429 | `TOO_MANY_REQUESTS` | Limite par source |

Côté écran, un échec du § 1 donne l'alerte de la fiche ; un échec du § 2 vaut un 204.
