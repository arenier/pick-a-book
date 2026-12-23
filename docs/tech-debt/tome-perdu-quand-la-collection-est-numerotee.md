# Le tome d'une notice est perdu quand sa collection est numérotée

Ouverte par la revue de la PR #106 (spec 003, réconciliation).

## Constat

L'adapter de la BnF lit le numéro d'une notice en `461$v`, et en `200$h` seulement à défaut
(`sru-response.ts`). Une notice qui porte son tome en `200$h` et le rang de sa collection en `461$v`
perd donc son tome. Deux tomes d'un même titre, dans deux collections différentes, sont alors réunis :
« Les Misérables » 1 en « Folio » n° 3223 et « Les Misérables » 2 en « Le Livre de poche » n° 964
donneraient un livre **confirmé** sur l'un des deux.

Exemple construit : aucune réponse enregistrée n'a cette forme. `200$h` et `461$v` y sont égaux
chaque fois que les deux sont présents.

## Pourquoi on a reporté

Lire `200$h` d'abord change plus que le regroupement : le tome lu serait comparé à un autre numéro, et un
livre aujourd'hui écarté pourrait devenir confirmé. Rien d'enregistré ne permet de le vérifier.

## Ce qu'il faudrait faire

Enregistrer une vraie notice de cette forme. Puis, quand `200$h` et `461$v` diffèrent, prendre `200$h`
pour tome et lire la zone `461` comme une collection, pas comme une série.

## À reprendre quand

Une réponse de la BnF montre `200$h` et `461$v` différents, ou un livre en plusieurs volumes est confirmé
sur le mauvais tome.
