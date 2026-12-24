# Feature Specification: Enrichissement bibliographique des livres confirmés

**Feature Branch**: `[004-bibliographic-enrichment]`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Enrichissement bibliographique : les champs de la notice BnF, stockés,
pour tous les livres confirmés ; le résumé et la couverture de Google Books à la demande, jamais
stockés, seulement quand la BnF n'en a pas"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - En savoir plus sur un livre confirmé (Priority: P1)

Devant l'étagère, l'utilisateur repère dans la liste un livre confirmé qui l'intrigue. Il l'ouvre et
lit sa **fiche** : éditeur, année, nombre de pages, format, collection, genre, langue et titre
d'origine d'une traduction, prix neuf, ISBN, et le résumé quand le catalogue de la BnF le donne. Il referme la fiche et retrouve la liste où il l'avait laissée.

**Why this priority**: Après la réconciliation, l'utilisateur sait que le livre existe, pas s'il
vaut d'être pris. La notice qui a confirmé le livre contient déjà de quoi en juger, et elle est
conservée (spec 003, FR-012) : cette story apporte l'essentiel de la valeur sans dépendre d'une
nouvelle source.

**Independent Test**: Peut être testée seule en ouvrant un livre confirmé dont la notice est connue,
et en comparant la fiche à la notice publique de la BnF.

**Acceptance Scenarios**:

1. **Given** un livre confirmé dont la notice donne l'éditeur, l'année, les pages et le format,
   **When** l'utilisateur l'ouvre, **Then** la fiche affiche ces informations et cite le catalogue
   général de la BnF.
2. **Given** un livre confirmé dont la notice n'a ni résumé, ni prix, ni collection, **When**
   l'utilisateur l'ouvre, **Then** ces lignes sont absentes : ni libellé vide, ni « inconnu ».
3. **Given** une fiche ouverte, **When** l'utilisateur la referme, **Then** il retrouve la liste à la
   même position.
4. **Given** un livre ambigu, inconnu du catalogue ou non vérifié, **When** la liste s'affiche,
   **Then** aucune fiche n'est proposée pour lui.
5. **Given** un livre ambigu que l'utilisateur vient de confirmer en choisissant une œuvre (spec 003,
   US2), **When** il l'ouvre, **Then** la fiche est celle de la notice choisie.

---

### User Story 2 - Ne pas prendre une édition pour une autre (Priority: P1)

La tranche ne dit pas de façon fiable de quelle édition il s'agit : la notice retenue décrit une
édition **représentative** de l'œuvre, pas forcément celle de l'étagère (spec 003, FR-007). La fiche
le dit, pour que l'utilisateur ne prenne pas le prix, le format, le nombre de pages ou l'ISBN
affichés pour ceux du livre qu'il a sous les yeux.

**Why this priority**: Sans cette précision, la fiche affirmerait des choses fausses sur l'exemplaire
en main, alors que le produit repose sur le fait qu'on peut se fier à ce qu'il affiche. Elle est
livrée avec US1, jamais après.

**Independent Test**: Peut être testée seule en ouvrant un livre qui existe en plusieurs éditions, et
en vérifiant que ce qui dépend de l'édition est présenté à part de ce qui vaut pour l'œuvre.

**Acceptance Scenarios**:

1. **Given** un livre confirmé, **When** l'utilisateur ouvre sa fiche, **Then** l'éditeur, l'année,
   les pages, le format, la collection, le prix et l'ISBN sont regroupés sous une mention qui dit
   qu'ils décrivent une édition de référence, et que celle de l'étagère peut différer.
2. **Given** une notice qui porte un prix, **When** la fiche s'affiche, **Then** ce prix est présenté
   comme le prix neuf de cette édition à sa parution, jamais comme la valeur du livre.

---

### User Story 3 - Lire un résumé quand la BnF n'en a pas (Priority: P2)

La BnF n'a un résumé que pour environ un livre confirmé sur cinq. Quand l'utilisateur ouvre un livre sans
résumé, la fiche va le chercher chez Google Books et le montre dans un **bloc à part**, attribué à Google,
avec la couverture quand Google en a une. Rien de ce que Google renvoie n'est conservé : rouvrir le livre
refait la demande.

**Why this priority**: Le résumé est ce qui aide le plus à choisir un livre qu'on ne connaît pas,
mais la fiche est déjà utile sans lui. Cette story dépend d'un service tiers, d'une clé et de
conditions d'affichage : elle vient dans un second temps, sans retarder US1 et US2.

**Independent Test**: Peut être testée seule en ouvrant un livre confirmé sans résumé BnF, connu de
Google Books, puis en vérifiant que le bloc s'affiche avec son attribution et que rien de son contenu
n'est retrouvable dans ce que le système conserve.

**Acceptance Scenarios**:

1. **Given** un livre confirmé sans résumé dans sa notice, que Google Books connaît, **When**
   l'utilisateur l'ouvre, **Then** la fiche BnF s'affiche aussitôt, puis le bloc Google Books avec le
   résumé, le logo exigé par Google et un lien vers la page du livre chez Google Books.
2. **Given** un livre dont la notice BnF a un résumé, **When** l'utilisateur
   l'ouvre, **Then** Google Books n'est pas interrogé et aucun bloc n'apparaît.
3. **Given** Google Books lent, en panne, à court de quota, ou qui ne connaît pas le livre, **When**
   l'utilisateur ouvre le livre, **Then** la fiche BnF reste entière et le bloc n'apparaît pas, sans
   message d'erreur.
4. **Given** un livre déjà ouvert avec un bloc Google Books, **When** l'utilisateur le rouvre plus
   tard et que Google ne répond plus, **Then** le bloc n'apparaît pas : aucune copie n'a été gardée.

---

### User Story 4 - Retrouver les fiches chez soi (Priority: P2)

Plus tard, l'utilisateur rouvre un envoi depuis l'historique et consulte les mêmes fiches, y compris
celles des envois réconciliés avant cette feature.

**Why this priority**: C'est le second usage du produit (spec 002) : relire tranquillement ce qu'on a
vu trop vite en rayon. La fiche BnF doit y être disponible sans dépendre du catalogue.

**Independent Test**: Peut être testée seule en ouvrant, le catalogue de la BnF étant injoignable, le
détail d'un envoi réconcilié avant cette feature, puis la fiche d'un de ses livres confirmés.

**Acceptance Scenarios**:

1. **Given** un envoi réconcilié avant cette feature, **When** l'utilisateur ouvre un de ses livres
   confirmés, **Then** la fiche s'affiche comme pour un envoi récent.
2. **Given** le catalogue de la BnF injoignable, **When** l'utilisateur ouvre un livre dont la notice
   complète est conservée, **Then** sa fiche s'affiche entière.

### Edge Cases

- **Notice conservée sous forme allégée** : certaines confirmations viennent d'une recherche qui ne
  ramène qu'une notice réduite (spec 003, étape « auteur seul »), sans pages ni prix. La notice
  complète est alors demandée à la BnF à la première ouverture de la fiche, puis conservée. Si la BnF
  ne répond pas, la fiche montre ce qu'elle a, le dit, et la demande est refaite à l'ouverture
  suivante (FR-008).
- **Google Books rend un autre livre** (même titre, autre auteur ; un autre tome) : la réponse est
  jugée par la même règle de correspondance que la réconciliation ; si elle ne correspond pas, c'est
  comme si Google ne connaissait pas le livre.
- **Google Books connaît le livre mais n'a pas de résumé** : le bloc n'apparaît pas, même s'il a une
  couverture.
- **Le résumé de Google est très long, contient de la mise en forme ou est dans une autre langue** : il
  est affiché en entier, sans réécriture, coupe ni traduction ; aucune mise en forme reçue ne peut
  altérer le reste de l'écran.
- **La fiche est refermée avant la réponse de Google** : la réponse est ignorée et ne s'affiche pas
  sur un autre livre.
- **La même œuvre apparaît deux fois sur l'étagère** : chaque ligne ouvre sa propre fiche.
- **Une couverture ne se charge pas** : la fiche reste lisible sans elle, sans image cassée.
- **Plusieurs prix, plusieurs ISBN ou une valeur illisible dans la notice** : la fiche montre ce
  qu'elle sait lire sans ambiguïté et omet le reste, plutôt que d'afficher une valeur douteuse.
- **Un genre dont le code n'a pas de libellé établi** : le genre est omis, le code n'est jamais montré.
  C'est fréquent sur les notices anciennes : 58 % des livres confirmés ont un genre affichable.
- **L'utilisateur ouvre beaucoup de fiches à la suite** : la limite de requêtes par source (spec 002,
  FR-014) peut refuser les demandes à Google Books ; le bloc n'apparaît pas, la fiche BnF si.

## Requirements *(mandatory)*

### Functional Requirements

**Fiche BnF**

- **FR-001**: Le système DOIT permettre d'ouvrir une fiche pour chaque livre confirmé, sur l'écran de
  résultat comme dans le détail d'un envoi, et uniquement pour les livres confirmés.
- **FR-002**: La fiche DOIT afficher, quand la notice BnF les porte : éditeur, année, nombre de pages,
  format, collection et numéro, ISBN, prix neuf, genre, langue, langue et titre d'origine d'une
  traduction, résumé.
- **FR-003**: Une information absente de la notice NE DOIT PAS laisser de trace à l'écran : ni libellé
  vide, ni valeur de remplacement.
- **FR-004**: Les informations propres à une édition (éditeur, année, pages, format, collection, prix,
  ISBN) DOIVENT être présentées comme celles d'une édition de référence, qui peut différer de celle de
  l'étagère. Le système NE DOIT PAS laisser croire qu'il a identifié l'exemplaire.
- **FR-005**: Le prix DOIT être présenté comme le prix neuf de l'édition de référence à sa parution. Le
  système NE DOIT PAS en déduire une estimation ni un jugement sur la valeur du livre. Un prix en
  francs reste en francs.
- **FR-006**: La fiche DOIT citer le catalogue général de la BnF et la date de dernière mise à jour de la
  notice, comme le demandent ses conditions, et donner un lien vers la notice publique. Un résumé
  affiche aussi la source que la notice lui donne (éditeur, Electre).
- **FR-007**: Les informations tirées de la BnF DOIVENT être conservées avec la réconciliation, et la
  fiche affichée sans rappeler la BnF quand la notice complète est déjà conservée. Cela vaut pour les
  envois réconciliés avant cette feature.
- **FR-008**: Quand seule une notice allégée est conservée, le système DOIT demander la notice complète
  à la première ouverture de la fiche et la conserver. Un échec NE DOIT ni changer le statut du livre,
  ni empêcher la fiche de s'afficher ; elle dit alors qu'elle est incomplète, et la demande est
  refaite à l'ouverture suivante.
- **FR-009**: L'enrichissement NE DOIT modifier ni le statut d'un livre, ni son score de
  réconciliation, ni ce qui a été lu sur la tranche, et NE DOIT PAS retarder l'affichage des statuts
  (spec 003, SC-003).

**Complément Google Books**

- **FR-010**: Google Books NE DOIT être interrogé qu'à l'ouverture de la fiche d'un livre confirmé, et
  seulement si la notice BnF n'a pas de résumé.
- **FR-011**: Le système NE DOIT RIEN conserver de ce que Google Books renvoie — résumé, couverture,
  identifiant ou tout autre champ —, ni en base, ni dans un cache, ni dans les journaux, ni dans les
  données de test publiées.
- **FR-012**: Ce qui vient de Google Books DOIT s'afficher dans un bloc distinct des informations de la
  BnF, sans modification du contenu, avec l'attribution et le logo exigés par Google et un lien bien
  visible vers la page du livre chez Google Books.
- **FR-013**: Le bloc DOIT porter un résumé ; il montre aussi la couverture quand Google Books en a une.
  Un résumé de la BnF l'emporte toujours : le bloc n'apparaît alors pas. Un texte de moins de
  80 caractères ne compte pas comme un résumé : le système DOIT alors passer au volume suivant qui
  correspond.
- **FR-014**: Le système NE DOIT afficher le bloc que si le livre rendu par Google Books correspond à la
  notice confirmée, selon la même règle que la réconciliation (spec 003, FR-003).
- **FR-015**: L'absence de réponse, l'erreur, le quota épuisé ou l'absence de correspondance chez
  Google Books NE DOIT produire ni message d'erreur ni attente bloquante : la fiche BnF s'affiche
  sans attendre Google, et le bloc n'apparaît pas.
- **FR-016**: Le système DOIT pouvoir fonctionner sans accès à Google Books configuré : les fiches BnF
  s'affichent, sans bloc.

### Key Entities

- **Fiche** : ce que l'utilisateur consulte en ouvrant un livre confirmé — les informations de l'œuvre,
  celles de l'édition de référence, leur source et, au besoin, le bloc Google Books.
- **Édition de référence** : l'édition décrite par la notice BnF retenue à la réconciliation (spec 003,
  FR-020). Elle représente l'œuvre ; ce n'est pas forcément l'exemplaire de l'étagère.
- **Enrichissement BnF** : les informations lues dans la notice complète, conservées avec la
  réconciliation. Il est complet, ou incomplet tant que seule une notice
  allégée est disponible.
- **Complément Google Books** : un résumé, une couverture et un lien, qui n'existent que le temps de
  l'affichage d'une fiche. Jamais conservé.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur le jeu de référence du projet, la fiche d'au moins 95 % des livres confirmés donne
  l'éditeur, l'année et le nombre de pages, et celle d'au moins 80 % un prix neuf.
- **SC-002**: La fiche BnF d'un livre dont la notice complète est conservée s'affiche en moins d'une
  seconde après l'ouverture, que Google Books réponde ou non.
- **SC-003**: Quand Google Books connaît le livre, le bloc apparaît en moins de 3 secondes ; au-delà de
  5 secondes, la demande est abandonnée.
- **SC-004**: Sur un contrôle manuel d'au moins 40 blocs, moins de 5 % décrivent un autre livre (seuil
  de retrait de Google Books, ADR 0014).
- **SC-005**: Après l'ouverture de fiches avec un bloc Google Books, une recherche dans tout ce que le
  système conserve ne retrouve aucun élément de leur contenu.
- **SC-006**: Le délai d'affichage des statuts de réconciliation reste celui de la spec 003 (SC-003).
- **SC-007**: Sur un écran de 360 px de large, la fiche se lit sans défilement horizontal, texte agrandi
  à 200 % compris.

## Assumptions

- **Livraison en deux temps** : US1, US2 et US4 d'abord (BnF seule), puis US3 (Google Books). Chaque
  temps est utilisable sans le suivant.
- **Google Books n'est jamais stocké** — décision actée avec le porteur du projet le 23/12/2026. Les
  conditions des API Google, lues ce jour-là, interdisent les copies permanentes et tout cache plus
  long que ne l'indique la réponse. L'ADR 0014 prévoyait de tout stocker, mais aussi que, si les
  conditions limitent la conservation, « le stockage de ces champs suit leur règle » : cette spec
  l'applique, sans nouvel ADR. L'identifiant du volume n'est pas gardé non plus, faute d'exception
  écrite pour lui.
- **Conséquence assumée** : les résumés de Google ne pourront servir ni à trier, ni à filtrer, ni à
  rapprocher un livre des préférences de l'utilisateur. `curation` s'appuiera sur les données de la
  BnF, dont le genre (58 % des livres, mesuré le 24/12/2026 ; l'ADR 0014 comptait les codes sans
  libellé).
- **La liste ne change pas**, sinon qu'un livre confirmé s'ouvre : l'écran de résultat sert à parcourir
  vite une étagère, et la fiche porte le détail. Elle se déplie
  dans la liste, sous sa ligne — choix de l'auteur du 24/12/2026, détaillé dans le
  [brief d'écran](design-brief.md).
- **Les notices retenues sont déjà conservées** (spec 003, FR-012), complètes ou allégées : aucun
  rattrapage en masse.
  La question laissée ouverte par l'ADR 0014, quand compléter un enrichissement incomplet, est tranchée
  ici : à l'ouverture suivante de la fiche (FR-008).
- **Vérifié au plan** ([research](research.md)) : 4 % des livres confirmés le sont sur une notice allégée ;
  les conditions du catalogue de la BnF couvrent les notices, résumés compris.
- **Pas de couverture venue de la BnF** : aucune condition d'utilisation trouvée, et peu de notices en
  signalent une. Un livre qui a son résumé BnF s'affiche donc sans image : devant l'étagère, l'utilisateur
  a déjà le livre sous les yeux.
- **Hors scope** : identifier l'édition exacte de l'étagère ; trier ou filtrer la liste sur ces
  informations ; estimer un prix d'occasion ; les notes et avis de lecteurs ; les prix littéraires ; les
  sujets détaillés et l'indice Dewey, trop rares (15 à 28 % des livres) ; une autre source de
  couvertures (OpenLibrary) ; le rapprochement avec la bibliothèque et les préférences (`curation`).
- Usage mono-utilisateur, comme les specs précédentes ; les fiches ne concernent que les envois du
  propriétaire.
