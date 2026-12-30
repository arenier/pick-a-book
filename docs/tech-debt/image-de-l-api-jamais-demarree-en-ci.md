# La CI ne démarre jamais l'image de l'API

## Constat

Aucun job de `ci.yml` ne construit ni ne démarre l'image de `docker/api.Dockerfile`. Une dépendance
absente de l'image, mais présente sur un poste de développement, y passe donc inaperçue.

C'est arrivé avec `pino-pretty`, une `devDependency` : `docker compose up` ne démarrait plus l'API, et
personne ne l'a vu avant le 2026-12-30. `docker-compose.yml` pose depuis `LOG_FORMAT: json`. Si cette
ligne disparaît, ou si l'API charge une autre `devDependency` par son nom, la CI restera verte.

## Pourquoi reporté

Le correctif de `docker compose` ne demandait pas ce contrôle. Construire l'image à chaque PR allonge la
CI : il faut choisir quand le faire.

## Ce qu'il faudrait faire

Un job qui lance `docker compose up --build --wait api` et interroge `/api/health`, limité aux PR qui
touchent `docker/`, `docker-compose.yml`, `apps/api`, les `libs` ou `yarn.lock`. Le voir échouer sans la
ligne `LOG_FORMAT: json` avant de le garder.

## À quel signal la reprendre

Le prochain démarrage de l'image qui échoue alors que la CI est verte, en local ou au déploiement, ou le
prochain changement de `docker/api.Dockerfile`.
