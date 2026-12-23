# Le contrat de `ShelfPhotosController` prouvé par appel direct

Ouverte par la revue de la PR #103 (spec 003), qui a corrigé le même défaut pour la réconciliation.

## Constat

`apps/api/src/recognition/shelf-photos.controller.spec.ts` appelle les méthodes du contrôleur et lit
le statut des exceptions qu'il lève. [`api-tests.md`](../../.claude/rules/backend/api-tests.md) demande
de prouver un contrat par de vraies requêtes : un statut, un corps ou un en-tête changé par Nest ou par
le filtre global échapperait à cette spec.

## Pourquoi on a reporté

Le fichier vient des specs 001 et 002 : `recognition` est hors du périmètre de la PR #103. Les specs
`shelf-photos.*.http.spec.ts` couvrent déjà une partie de ces cas.

## Ce qu'il faudrait faire

Supprimer les cas que les specs HTTP couvrent déjà, et y déplacer les autres (502 journalisé, échec du
stockage, vignette inutilisable) avec `testing/running-api.ts`.

## À reprendre quand

Une PR change `ShelfPhotosController` ou sa spec.
