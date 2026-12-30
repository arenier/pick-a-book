# `docker compose up` ne démarre pas l'API

## Constat

Avec `docker compose up --build`, l'API s'arrête au démarrage :
`unable to determine transport target for "pino-pretty"`. Constaté le 2026-12-30, sur `main` comme sur
la branche de la montée de Nx 23.3.3.

`docker-compose.yml` lance l'API avec `NODE_ENV=development`, et ce mode écrit les logs par
`pino-pretty` (`apps/api/src/logging/logger-options.ts`). Or `pino-pretty` est dans les
`devDependencies` de l'API, que `docker/api.Dockerfile` laisse hors de l'image. La même image démarre
avec `NODE_ENV=test`, et la production, en `NODE_ENV=production`, n'est pas concernée.

`yarn api`, `yarn web` et `docker compose up db bucket` marchent. Seule la stack complète est touchée,
celle que donnent `README.md` et `CLAUDE.md`.

## Pourquoi reporté

Trouvé en montant Nx, sans rapport avec lui. Aucun contrôle de la CI ne démarre l'image.

## Ce qu'il faudrait faire

Garder les logs JSON quand l'API tourne dans l'image, sans y ajouter `pino-pretty` : par exemple, un
réglage du format des logs distinct de `NODE_ENV`, que `docker-compose.yml` poserait. Vérifier ensuite
que `/api/health` répond après `docker compose up --build`.

## À quel signal la reprendre

Le prochain changement de `docker-compose.yml`, de `docker/api.Dockerfile` ou de la configuration des
logs, ou la première personne qui suit le `README.md` pour démarrer le projet.
