# ADR 0019 — Demander à la BnF les livres importés, par leur seul ISBN

Statut : accepté · Date : 2026-12-25 · PR : [#130](https://github.com/arenier/pick-a-book/pull/130) · Complète l'ADR
[0014](0014-referentiel-bibliographique-bnf.md) (référentiel) · Liée à l'ADR [0010](0010-decoupage-bounded-contexts.md)
(contexte `curation`)

## Contexte

La [spec 006](../../specs/006-personal-library/spec.md) importe la bibliothèque et la liste de souhaits depuis un export de
BookShelf, puis les compare aux livres d'une étagère. Ceux-ci portent le titre et les auteurs de la BnF ; l'export porte les
siens, souvent brouillons (série entre parenthèses, « French Edition », auteur écrit deux fois).

L'ADR 0014 n'appelle la BnF que pour réconcilier une lecture, et garde tout ce qu'elle répond dans `bibliography`. Or la
liste des livres de quelqu'un est une donnée personnelle, que ce contexte ne doit pas porter (ADR 0010).

Mesure du 25/12/2026 sur l'export réel, 95 livres : **81 sont connus de la BnF par leur ISBN**, sans une erreur, en 20 secondes
à quatre requêtes en parallèle. 34 ne répondent qu'à la forme à 10 chiffres. Pour 6 des 81, le titre de la BnF ne
recoupe pas celui de l'export.

## Décision

**À l'import, l'API demande à la BnF le titre et les auteurs de référence de chaque livre, par son ISBN et rien d'autre.**

- `bibliography` pose la question et rend un DTO ; il ne garde ni l'ISBN demandé, ni la réponse. **C'est `curation` qui garde
  la forme de référence**, avec le livre, et elle disparaît avec lui.
- Cette réponse n'est pas une réconciliation : elle ne donne aucun statut, et ne passe pas par la cascade.
- L'appel est toléré. Sans réponse, le livre sert avec les données de l'export et sera redemandé.

## Conséquences

- La comparaison se fait entre deux formes de la même source pour la plupart des livres. **La forme de l'export est gardée à
  côté** : elle sert seule pour les livres inconnus de la BnF, et la mesure montre que les deux peuvent diverger.
- Les deux formes de l'ISBN sont essayées, soit jusqu'à deux requêtes par livre.
- Les recherches partagent la limite de quatre requêtes en parallèle, et passent après une réconciliation : quelqu'un attend
  devant l'étagère.
- Une grande bibliothèque prend longtemps : environ dix minutes pour 3 000 livres, à ce rythme. L'import n'attend pas ces
  réponses.
- La BnF voit passer une suite d'ISBN, sans savoir à qui ils sont ni s'ils sont possédés ou recherchés. L'écran d'import le
  dit (spec 006, FR-017).
- Rule modifiée : [`bibliography.md`](../../.claude/rules/backend/bibliography.md).

### Ce qui la rouvrirait

- Moins de la moitié des livres d'un export sont connus par leur ISBN → comparer sur les seules données de l'export.
- La BnF limite ou refuse ces requêtes → une base locale tirée de ses données ouvertes, déjà envisagée par l'ADR 0014.

## Alternatives écartées

- **Se contenter de l'export** : aucun appel, rien ne sort. Mais ses titres et ses auteurs sont trop irréguliers pour viser 95 %
  de livres signalés sans erreur (SC-001).
- **Chercher aussi par titre et auteur** les livres inconnus par ISBN : on en retrouverait davantage. Mais ce serait transmettre
  des titres, et une recherche peut se tromper de livre sans personne pour le voir.
- **Garder les réponses dans `bibliography`**, comme les autres : elles resserviraient. Mais elles y dessineraient la
  bibliothèque de quelqu'un, qui survivrait à son effacement.
