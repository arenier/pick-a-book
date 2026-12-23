# Une édition numérotée par sa collection passe pour une autre œuvre

Ouverte par la revue de la PR #102 (spec 003, réconciliation).

## Constat

Le regroupement par œuvre exige des numéros de tome égaux
([research §5.6](../../specs/003-bibliographic-reconciliation/research.md)). Or la BnF met aussi dans ce
champ le rang d'un livre dans une collection. « 2001, l'odyssée de l'espace », bien lu, ressort ambigu :
une édition porte le numéro 26 de la « Collection Science-fiction » (réponse enregistrée
`odyssee-2001.xml`). FR-007 veut pourtant qu'une édition ne rende jamais un livre ambigu.

## Pourquoi on a reporté

La règle est écrite dans la research et sépare utilement les tomes d'une même série : la changer est une
décision, pas une correction.

## Ce qu'il faudrait faire

Ne séparer deux notices par leur numéro que si le titre du tome est aussi le nom de la série (« Éternels »
tome 1 et tome 3). Quand le tome a son propre titre (« Du côté de chez Swann »), le numéro n'ajoute rien.
Mettre à jour la research §5.6 dans le même changement.

## À reprendre quand

La règle est tranchée, ou la mesure T066 (`yarn bench`) compte un livre bien lu ambigu entre deux
éditions de la même œuvre.
