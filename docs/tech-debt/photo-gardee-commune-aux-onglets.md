# La photo gardée est commune à tous les onglets

Ouverte par la revue de la PR #140 (spec 005, écrans de connexion).

## Constat

Pendant une connexion, la photo choisie est gardée dans une seule case du navigateur
(`apps/web/src/features/access/api/photo-store.ts`), alors que la marque « une photo est attendue » est propre à chaque
onglet. Deux onglets dont l'accès est fermé, chacun avec une photo : la seconde écrase la première, et le premier onglet
revient de Google avec la photo de l'autre.

## Pourquoi on a reporté

Il faut deux onglets ouverts, deux photos choisies et pas envoyées, et un accès perdu au même moment :
l'application sert à une personne, debout, sur un téléphone. La photo rendue est affichée avant tout envoi, et ne part jamais
seule : l'erreur se voit et ne coûte rien. Une case par onglet demande aussi d'effacer celles des onglets jamais revenus.

## Ce qu'il faudrait faire

Une clé par onglet, gardée dans `sessionStorage` ; à l'ouverture, effacer les photos périmées de
toutes les clés ; à la déconnexion, toutes les effacer.

## À reprendre quand

La première fois qu'une photo rendue n'est pas la bonne, ou dès qu'un second écran a besoin de garder
quelque chose pendant une connexion.
