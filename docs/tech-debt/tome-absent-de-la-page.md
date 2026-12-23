# La page que rend la BnF peut être incomplète

Ouverte par la revue de la PR #102 (spec 003, réconciliation).

## Constat

La mention de tome n'entre pas dans la requête, et une page s'arrête à 20 notices (100 pour l'étape
« auteur seul »). Pour une longue série, le bon tome peut donc ne pas y être. Relevé le 2026-12-23 :
« Naruto » / Masashi Kishimoto compte 241 notices ; ni le tome 5 ni le tome 45 ne sont parmi les 20
premières. Avec l'auteur lu, « Naruto T45 » finit ambigu sur une notice sans numéro, qui n'est pas le
bon livre ; sans auteur lu, il finit « non trouvé », et ce verdict est définitif.

Le même défaut fausse un titre courant lu sans auteur : `numberOfRecords` est lu puis oublié, et la page
est jugée comme si elle était complète. Si les homonymes sont au-delà de la 20ᵉ notice, le livre est
**confirmé** là où FR-005 veut un ambigu. Exemple de page tronquée : « Les Misérables », 641 notices
(`permuted-title-only.xml`).

## Pourquoi on a reporté

Changer la requête ou la taille des pages change la cascade mesurée par l'étude de l'issue #20
([research §5 et §6](../../specs/003-bibliographic-reconciliation/research.md)). La fréquence du cas
sur de vraies étagères n'est pas connue : une série longue, lue avec son numéro.

## Ce qu'il faudrait faire

Mesurer sur le jeu de référence, puis, si le cas pèse :

- demander le titre avec son numéro quand un tome est lu. L'index titre de la BnF contient la série et
  son tome : « Éternels 3 » rend exactement les trois éditions du tome 3 (`eternels-3.xml`). La cascade
  le fait déjà pour un tome sans mot qui le dise ; pas pour « tome 45 » ;
- faire remonter jusqu'au domaine que la page est incomplète, et rendre ambigu un titre confirmé sans
  auteur sur une telle page. Sans mesure, cette règle rendrait ambigus beaucoup de classiques.

## À reprendre quand

La mesure T066 (`yarn bench`) compte un livre avec tome lu qui finit « non trouvé », ou ambigu sans que
le bon tome soit candidat ; ou un livre confirmé à tort sur le titre seul.
