# Feature Specification: Ma bibliothèque devant l'étagère

**Feature Branch**: `[006-personal-library]`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "J'ai une partie de ma bibliothèque et ma liste de souhaits dans
BookShelf, je peux en faire un export. Devant une étagère, je veux voir ce que je cherche et ce que j'ai déjà."

> **Vocabulaire** (ADR 0010). La **bibliothèque** est l'ensemble des livres possédés ; la **liste de
> souhaits**, les livres recherchés ; un **auteur connu**, un auteur dont l'utilisateur possède au moins un
> livre ; une **suggestion**, un livre de l'étagère mis en avant, avec sa raison.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Repérer ce que je cherche et ce que j'ai déjà (Priority: P1)

Chez lui, l'utilisateur donne à l'application l'export de BookShelf. Devant une étagère, il prend sa photo
comme d'habitude. Les livres de sa liste de souhaits ressortent en premier, puis ceux des auteurs qu'il a
déjà chez lui. Les livres qu'il possède sont signalés, pas suggérés.

**Why this priority**: C'est la réponse la plus sûre à « lequel prendre ? » : elle se fonde sur ce que
l'utilisateur a lui-même noté, sans interprétation. Elle a de la valeur seule, même si rien d'autre n'est
livré.

**Independent Test**: Importer un export connu, analyser une étagère qui porte un livre recherché, un livre
possédé et un autre livre d'un auteur possédé, et vérifier les trois mentions.

**Acceptance Scenarios**:

1. **Given** un export importé, **When** l'étagère porte un livre de la liste de souhaits, **Then** il est
   suggéré avant tous les autres, avec la raison « Dans votre liste de souhaits ».
2. **Given** un livre possédé, **When** il est sur l'étagère, même dans une autre édition, **Then** il est
   signalé « Vous l'avez déjà » et n'est pas suggéré.
3. **Given** un auteur dont l'utilisateur possède au moins un livre, **When** l'étagère porte un autre livre
   de lui, **Then** ce livre est suggéré, avec l'auteur pour raison.
4. **Given** aucun export importé, **When** l'utilisateur analyse une étagère, **Then** la liste s'affiche
   comme aujourd'hui, avec une invitation à importer sa bibliothèque.

---

### User Story 2 - Mettre ma bibliothèque à jour (Priority: P2)

Quelques mois plus tard, l'utilisateur refait un export et l'importe. L'application lui dit ce qui va changer,
puis remplace l'ancienne liste par la nouvelle.

**Why this priority**: Sans mise à jour, l'application finit par suggérer des livres déjà achetés. Mais le
premier import suffit à commencer.

**Independent Test**: Importer un export, puis un second qui ajoute, retire et déplace des livres, et vérifier
que seul le second fait foi.

**Acceptance Scenarios**:

1. **Given** un premier export importé, **When** l'utilisateur en choisit un second, **Then** il voit combien
   de livres possédés et recherchés il contient, à côté des nombres actuels, avant de confirmer.
2. **Given** un livre passé de la liste de souhaits à la bibliothèque, **When** le nouvel export est importé,
   **Then** ce livre est signalé comme possédé, et n'est plus suggéré.
3. **Given** un fichier qui n'est pas un export reconnu, **When** il est choisi, **Then** rien n'est remplacé,
   et l'écran dit pourquoi.

---

### Edge Cases

- **Livre à la fois possédé et recherché** dans l'export : les deux mentions s'affichent, et il est suggéré ;
  l'utilisateur cherche sans doute une autre édition.
- **Livre de l'étagère non confirmé par la BnF** (ambigu, inconnu, non vérifié) : il est comparé à la liste de
  souhaits et à la bibliothèque d'après ce qui a été lu sur la tranche, avec une mention qui dit que c'est à
  vérifier. Il n'est pas suggéré pour son auteur. Si aucun auteur n'a été lu, seul un titre identique
  compte, et la mention dit que l'auteur n'a pas été vérifié.
- **Tomes d'une série** : posséder le tome 1 ne fait pas dire que le tome 2 est possédé.
- **Même titre, autre auteur** : ce n'est pas le même livre.
- **Titre brouillon dans l'export** : série et numéro entre parenthèses (« Titre (Série, #7) »), « (French
  Edition) », majuscules sans accents, titre et sous-titre répétés. Le livre est reconnu quand même.
- **Plusieurs auteurs**, ou un auteur suivi de ses dates ou écrit deux fois dans deux alphabets : chacun compte, et
  un auteur « Collectif » n'est jamais un auteur connu.
- **Ligne d'export illisible** (sans titre) : elle est ignorée et comptée, le reste est importé.
- **Export de plusieurs milliers de livres** : l'import aboutit, ou est refusé entier avec sa raison.
- **Ancien envoi rouvert depuis l'historique** : ses mentions se calculent avec la bibliothèque d'aujourd'hui.

## Requirements *(mandatory)*

### Functional Requirements

**Import**

- **FR-001**: L'utilisateur DOIT pouvoir importer un export de BookShelf, d'où viennent les livres possédés et les
  livres recherchés.
- **FR-002**: Avant d'enregistrer, le système DOIT montrer le nombre de livres possédés, recherchés et ignorés, et
  attendre l'accord de l'utilisateur.
- **FR-003**: Un import confirmé DOIT remplacer entièrement le précédent. Un import refusé ou interrompu NE DOIT
  RIEN changer.
- **FR-004**: L'utilisateur DOIT pouvoir effacer sa bibliothèque et sa liste de souhaits. Elles disparaissent des
  sauvegardes de la base à mesure que celles-ci sont remplacées (ADR 0006).
- **FR-005**: Le système DOIT demander à la BnF le titre et les auteurs de référence de chaque livre importé, par son
  ISBN. Un livre qu'elle ne connaît pas garde le titre et les auteurs de l'export. Une BnF en panne NE DOIT PAS faire
  échouer l'import : les livres restants servent avec les données de l'export, et sont redemandés
  à l'ouverture suivante de l'écran de la bibliothèque.

**Rapprochement avec l'étagère**

- **FR-006**: Le système DOIT comparer chaque livre de l'étagère à la bibliothèque et à la liste de souhaits **au
  niveau de l'œuvre** : une autre édition du même livre compte, un autre tome ne compte pas (ADR 0014).
- **FR-007**: Un livre possédé DOIT être signalé, et NE DOIT PAS être suggéré, sauf s'il est aussi recherché.
- **FR-008**: Un livre recherché DOIT toujours être suggéré, et placé avant les autres.
- **FR-009**: Un livre confirmé d'un auteur connu, que l'utilisateur ne possède pas, DOIT être suggéré.
- **FR-010**: Un rapprochement fait sur un livre non confirmé DOIT être présenté comme à vérifier.

**Affichage**

- **FR-011**: Chaque suggestion DOIT donner sa raison en toutes lettres. Un livre suggéré à plusieurs titres
  les donne tous.
- **FR-012**: Les suggestions DOIVENT se repérer sans parcourir toute la liste, et chacune DOIT permettre de
  retrouver le livre sur l'étagère. La liste complète reste accessible.
- **FR-013**: Les livres reconnus DOIVENT s'afficher sans attendre les mentions, et une panne du rapprochement
  NE DOIT PAS les masquer.
- **FR-014**: Le prix NE DOIT PAS entrer dans les suggestions.

**Données personnelles**

- **FR-015**: La bibliothèque et la liste de souhaits NE DOIVENT apparaître ni dans les journaux, ni dans le dépôt,
  ni dans les données de test publiées. Elles ne sont accessibles qu'à un appareil reconnu (spec 005).
- **FR-016**: Seuls le titre, le sous-titre, les auteurs, l'ISBN, la série, le tome et le statut possédé ou recherché
  DOIVENT être conservés ; le reste de l'export (résumé, prix d'achat, prêts, notes) est ignoré.
- **FR-017**: Le système NE DOIT transmettre ni la bibliothèque ni la liste de souhaits à un service tiers, à une
  exception près : la BnF, à qui il demande un livre par son seul ISBN (FR-005). Rien n'y dit à qui sont ces livres,
  ni s'ils sont possédés ou recherchés. L'écran d'import DOIT l'annoncer.

### Key Entities

- **Livre possédé / livre recherché**: titre, sous-titre, auteurs, ISBN, série et tome, et la forme de référence de la
  BnF quand elle le connaît. Vient toujours du dernier import.
- **Import**: sa date, et le nombre de livres possédés, recherchés et ignorés.
- **Suggestion**: un livre de l'étagère, et une ou plusieurs raisons.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur un jeu de contrôle construit pour cela, au moins 95 % des livres possédés ou recherchés présents
  sur l'étagère et confirmés sont signalés, et aucun ne l'est à tort : ni un livre d'un autre auteur, ni un autre
  livre ou un autre tome du même.
- **SC-002**: L'export réel de l'utilisateur est importé sans ligne perdue, en trois gestes au plus. Il est
  utilisable en moins de 5 secondes, sans attendre la BnF, dont les réponses arrivent en moins d'une minute.
- **SC-003**: Les mentions s'affichent moins d'une seconde après les statuts des livres, pour une étagère de 40
  livres.
- **SC-004**: Une recherche dans les journaux ne retrouve aucun titre de la bibliothèque.

## Assumptions

- **La spec 005 (Authentification) est livrée avant** : ces données sont personnelles.
- **Usage mono-utilisateur** : une bibliothèque, une liste de souhaits.
- **Export vu le 24/12/2026** : un fichier CSV, une ligne par livre, avec titre, auteurs, ISBN et une colonne qui
  distingue les livres recherchés. Les colonnes de note et de lecture existent, mais sont vides : rien ne s'appuie
  dessus. Le format n'est pas documenté et peut changer ; un fichier qui n'a pas les colonnes attendues est refusé.
- **La BnF est interrogée à l'import**, par ISBN seulement :
  [ADR 0019](../../docs/adr/0019-demander-a-la-bnf-les-livres-importes.md).
- **Comparer aussi les livres non confirmés** (FR-010) élargit ce que l'ADR 0010 dit en passant : il ne cite, vers
  `curation`, que les livres résolus. La découpe en contextes ne change pas, et le choix se défait en changeant un filtre :
  il reste dans cette spec, et le plan en donnera le détail.
- **Mesure du 25/12/2026** : la BnF connaît 81 des 95 livres de l'export réel par leur ISBN. Les 14 autres sont comparés avec
  les données de l'export.
- **L'interface passe par `/impeccable shape`** avant le plan.
- **Hors scope** : gérer sa bibliothèque dans l'application (parking) ; se connecter à BookShelf sans export
  (écarté : un export suffit) ; les envies et les thématiques (spec 007).
