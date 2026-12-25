# site-publisher

Publie le front sur **Firebase Hosting** ([ADR 0016](../../docs/adr/0016-front-et-api-a-la-meme-adresse.md),
[spec 005](../../specs/005-authentication/research.md) § 11). Le workflow de déploiement le lance ; l'exploitation est
dans [`infra/README.md`](../../infra/README.md#front-appsweb--firebase-hosting).

## Deux temps

`main.js prepare` remet le site à Google sans le mettre en ligne :

1. Crée une version avec sa configuration : `/api/**` relayé vers Cloud Run, les en-têtes de cache et de sécurité.
2. Déclare **tous** les fichiers du site, par leur empreinte.
3. Envoie ceux que Google n'a pas encore, puis ferme la version.

`main.js release <version>` met en ligne cette version, d'un bloc.

**Le déploiement prépare avant de remplacer l'API, et publie après.** Une fois l'API remplacée, l'ancien front peut ne plus lui
correspondre : tout ce que Hosting peut refuser doit l'être avant. Une étape qui échoue arrête tout et donne son nom, sans
rien changer en ligne. Un dossier sans `index.html` est refusé : une version remplace le site entier.

## Configuration

`release` ne lit que les deux dernières.

| Variable | Rôle |
|---|---|
| `HOSTING_SITE` | Nom du site (`web_site_id` dans `infra/envs/prod`). |
| `SITE_FOLDER` | Le front construit (`apps/web/dist`). |
| `API_SERVICE`, `REGION` | Le service Cloud Run qui reçoit `/api/**`. |
| `GOOGLE_ACCESS_TOKEN` | Jeton Google de courte durée. Jamais journalisé. |
| `GOOGLE_QUOTA_PROJECT` | Depuis un poste seulement : Google refuse le jeton d'une personne qui ne nomme pas de projet. |

## L'ancienne adresse

`print-moved-page.js <origine>` écrit la page laissée dans l'ancien bucket : elle mène au même écran de la nouvelle adresse.

## Sans dépendance

`dist/` tourne seul, sans `node_modules` : le déploiement le lance avec l'identité de production, et aucun paquet tiers ne doit
la voir. `firebase-tools` ferait le même travail, avec un très grand arbre de dépendances.

## Tests

Contre un faux Hosting local, en vrai HTTP, écrit d'après
[le guide de l'API](https://firebase.google.com/docs/hosting/api-deploy). La vraie API n'est appelée qu'au déploiement, qui
relit ensuite la page, ses fichiers et leurs en-têtes par l'adresse publique.
