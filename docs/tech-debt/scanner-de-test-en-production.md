# La production peut démarrer sur le scanner de test

Ouverte par la revue de la PR #103 (spec 003), qui a fermé le même défaut pour le catalogue
bibliographique.

## Constat

- `SHELF_SCANNER_PROVIDER` vaut `stub` par défaut, y compris avec `NODE_ENV=production` : l'API
  démarre et rend, pour toute photo, les livres fictifs du scanner de test.
- `infra/envs/prod` injecte les clés des fournisseurs mais **ne pose pas** `SHELF_SCANNER_PROVIDER`,
  alors que la [note 0001](../decisions/0001-fournisseur-vlm-par-defaut.md) dit que la production pose
  `gemini`. Un déploiement depuis cette configuration utilise donc `stub`.

## Pourquoi on a reporté

Refuser `stub` en production sans poser la variable ferait échouer le démarrage. La poser active un
service payant, et suppose que `GEMINI_API_KEY` est remplie dans Secret Manager : ce n'est pas l'objet
de la spec 003, et ça ne se vérifie pas depuis le dépôt.

## Ce qu'il faudrait faire

1. Poser `SHELF_SCANNER_PROVIDER = "gemini"` dans `api_env` (`infra/envs/prod`), test `plan` d'abord.
2. Refuser `stub` au démarrage quand `NODE_ENV=production`, comme `readBibliographicCatalog`.

## À reprendre quand

Avant le prochain `apply` ou déploiement de l'API en production.
