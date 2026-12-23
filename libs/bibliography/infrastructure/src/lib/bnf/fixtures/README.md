# Réponses enregistrées de la BnF

Réponses de l'API SRU du catalogue général de la BnF, rejouées par les specs des adapters `bnf`
et par la spec d'appariement de bout en bout (`bnf-matching.spec.ts`). Aucun appel réseau en CI
([`adapters.md`](../../../../../../../.claude/rules/backend/adapters.md)).

## Provenance

**Appels réels**, faits une fois le **2026-12-21**, le **2026-12-23** pour les cas marqués †, ou le
**2026-12-24** pour les cas marqués ‡, sur
`https://catalogue.bnf.fr/api/SRU`, avec un `User-Agent` qui nomme le projet. Chaque fichier est la
réponse entière, telle que reçue, sans retouche ; elle ne contient ni clé ni donnée personnelle
(l'API est publique et anonyme). Les cas sont ceux de
l'[ADR 0014](../../../../../../../docs/adr/0014-referentiel-bibliographique-bnf.md) ; ceux marqués †
viennent de la revue de la PR qui a fondé le contexte ; ceux marqués ‡, de la
[spec 004](../../../../../../../specs/004-bibliographic-enrichment/spec.md).

L'URL de chaque fichier est celle que construisent les adapters pour la requête de la cascade
qu'il rejoue ; `testing/bnf-recordings.ts` la répète, et un adapter qui en construirait une autre
ne trouverait pas d'enregistrement.

| Fichier | Cas | Requête (CQL) |
|---|---|---|
| `percy-title-and-author.xml` | série et tome, titre et auteur | `bib.title all "Percy Jackson La Mer des Monstres" and bib.author all "Rick Riordan" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `percy-segment.xml` | série et tome, un segment seul | `bib.title all "La Mer des Monstres" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `lunes-17.xml` | un nombre qui distingue deux œuvres | `bib.title all "17 lunes" and bib.author all "Kami Garcia" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `lunes-18.xml` | un nombre qui distingue deux œuvres | `bib.title all "18 lunes" and bib.author all "Kami Garcia" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `eternels.xml` | une mention de tome lue | `bib.title all "Éternels" and bib.author all "Alyson Noël" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `aswany-title-and-author.xml` | auteur translittéré, titre et auteur | `bib.title all "L'Immeuble Yacoubian" and bib.author all "Alaa El Aswany" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `aswany-title-only.xml` | auteur translittéré, titre seul | `bib.title all "L'Immeuble Yacoubian" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `aswany-authority.xml` | la notice d'autorité d'Alaa El Aswany | `aut.recordid any "14623756"` · `unimarcXchange` · 1 |
| `pavots.xml` | roman et adaptation en BD de même titre | `bib.title all "Le Mystère des pavots blancs" and bib.author all "Nancy Springer" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `pennac-ferrandez.xml` | illustrateur cosignataire | `bib.title all "L'Œil du loup" and bib.author all "Pennac" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `exercices-de-style.xml` | fausse ambiguïté d'éditions (20 notices sur 52) | `bib.title all "Exercices de style" and bib.author all "Raymond Queneau" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `misspelt-title-and-author.xml` | titre fauté, titre et auteur | `bib.title all "Le Petit Prinse" and bib.author all "Antoine de Saint-Exupéry" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `misspelt-author-only.xml` | titre fauté, auteur seul en Dublin Core (100 notices sur 525) | `bib.author all "Antoine de Saint-Exupéry" and bib.doctype any "a"` · `dublincore` · 100 |
| `permuted-title-and-author.xml` | témoin permuté, titre et auteur | `bib.title all "Les Misérables" and bib.author all "Gustave Flaubert" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `permuted-title-only.xml` | témoin permuté, titre seul (20 notices sur 641) | `bib.title all "Les Misérables" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `fabricated-title-and-author.xml` | témoin fabriqué, titre et auteur | `bib.title all "Le Jardin des horloges muettes" and bib.author all "Claire Vauthier" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `fabricated-title-only.xml` | témoin fabriqué, titre seul | `bib.title all "Le Jardin des horloges muettes" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `peste-novel-and-manga.xml` | † roman et adaptation en manga de quatre tomes sous le même titre (20 notices sur 58) | `bib.title all "La Peste" and bib.author all "Albert Camus" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `odyssee-2001.xml` | † un nombre qui appartient au titre, lu comme une mention de tome | `bib.title all "l'odyssée de l'espace" and bib.author all "Arthur Clarke" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `multilingual-author-only.xml` | † notices multilingues, titres et éditeurs marqués `xml:lang` (100 notices sur 624) | `bib.author all "Jean-Paul Sartre" and bib.doctype any "a"` · `dublincore` · 100 |
| `eternels-3.xml` | † un tome lu sans mot qui le dise, demandé avec le titre | `bib.title all "Éternels 3" and bib.author all "Alyson Noël" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `hollow-city.xml` | † un tome lu en chiffres romains entre parenthèses | `bib.title all "Hollow City" and bib.author all "Riggs" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `question-mark.xml` | † un titre qui porte un « ? », joker en CQL | `bib.title all "Qui es-tu Alaska ?" and bib.author all "John Green" and bib.doctype any "a"` · `unimarcXchange` · 20 |
| `initials-author-only.xml` | † un auteur que le catalogue écrit en initiales, « Rowling, J. K. (1965-....). Auteur du texte » (100 notices sur 192) | `bib.author all "Rowling" and bib.doctype any "a"` · `dublincore` · 100 |
| `record-by-ark.xml` | ‡ la notice complète d'un ARK connu | `bib.persistentid any "ark:/12148/cb46889296x"` · `unimarcXchange` · 1 |
| `empty-term-diagnostic.xml` | † un diagnostic SRU (« Termes vides non supportés ») rendu en HTTP 200 avec 0 notice | `bib.title all "" and bib.doctype any "a"` · `unimarcXchange` · 20 |

## Ce que les enregistrements ont appris

- L'index auteur de la BnF exige chaque mot demandé : « D. Pennac » ne trouve que les notices
  où figure un mot « d ». L'adapter retire donc les initiales du terme auteur.
- Le numéro de tome est en `461$v` ; la série y est en `461$t`, souvent répétée en `225`
  (collection) avec « tome 4 » en `$v`.
- Le numéro d'une notice d'autorité est en `$3` des zones `700`–`702`, et se demande par
  `aut.recordid`.
- L'index titre contient aussi la série et son tome (`225`) : « Éternels 3 » rend les trois éditions du
  tome 3, dont le titre propre est « Le pays des ombres ».
- Un « ? » est un joker en CQL, mais la BnF l'ignore : « Qui es-tu Alaska ? » rend ses six éditions,
  comme « Alaska? » sans espace (essayé le 2026-12-23, non enregistré).
- Les titres portent la ligature « œ » écrite « oe ».
- En Dublin Core, une notice multilingue répète ses champs avec un attribut `xml:lang`, la
  translittération d'abord.
- En Dublin Core, une mention d'édition remplace la barre qui précède la responsabilité : « Lettres à sa
  mère (2e éd.) Antoine de Saint-Exupéry ».
- Une requête que la BnF refuse revient en HTTP 200, avec 0 notice et un bloc `diagnostics`.

## Les renouveler

Rejouer chaque URL du tableau (à la main ou par un script jetable), en gardant le `User-Agent` du
projet, et remplacer les fichiers. Les attentes de `bnf-matching.spec.ts` peuvent changer avec le
catalogue : c'est ce que le renouvellement sert à voir.
