# Les tests de limitation de débit échouent sur macOS

## Constat

Sur un poste macOS, `yarn check` échoue sur `apps/api/src/http/throttling.http.spec.ts` et
`shared-budget.http.spec.ts` : `fetch failed`, causé par `ECONNRESET` à la connexion. Constaté le
2026-12-24, sur `main` comme sur la branche de la PR #126, avec Node 26.5.1 comme avec 26.15.1. De 5 à
7 tests échouent selon les essais. Les mêmes fichiers passent en CI, sous Linux.

Ces specs envoient environ 300 requêtes d'un coup (`repeat`), donc autant de connexions à ouvrir. macOS
n'en garde que 128 en attente (`kern.ipc.somaxconn`), contre 4096 dans un conteneur Linux. C'est
l'explication la plus probable, pas une cause prouvée : l'essai avec une limite relevée n'a pas été
fait.

## Pourquoi reporté

Trouvé en mettant à jour des dépendances, sans rapport avec elles. La CI joue ces tests et fait foi.

## Ce qu'il faudrait faire

Dans `repeat`, envoyer les requêtes par lots de moins de 128 au lieu de toutes à la fois : le budget
par minute compte les requêtes, pas leur simultanéité. Vérifier ensuite sur macOS que les deux
fichiers passent.

## À quel signal la reprendre

Le prochain changement de l'une de ces deux specs ou de la limitation de débit, ou le premier `yarn
check` local dont l'échec attendu en cache un vrai.
