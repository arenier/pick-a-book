# La lecture du bucket et la base n'ont pas de délai explicite

Ouverte par la relecture de la PR #110 (délai de l'appel au scanner).

## Constat

- `GcsShelfPhotoStorageAdapter` construit son client `Storage` sans délai ni politique de reprise :
  ce sont les valeurs par défaut du SDK qui décident.
- Le pool Postgres (`apps/api/src/database/database.module.ts`) ne pose ni délai de connexion, ni
  délai de requête.
- Le bail d'une tentative (`ATTEMPT_LEASE_MS`, 5 min) court dès `startAttempt`. Il couvre donc aussi
  la lecture de la photo et l'écriture du résultat, pas seulement les 90 s laissées au VLM. Si elles
  prenaient plus de 3 min 30, une seconde analyse pourrait démarrer avant la fin de la première.

La rule [`performance.md`](../../.claude/rules/backend/performance.md) demande un délai à tout appel
externe.

## Pourquoi on a reporté

Le cas n'a pas été observé, et la PR #110 portait sur l'appel au VLM, le seul facturé et le seul lent
en usage normal.

## Ce qu'il faudrait faire

Poser un délai explicite sur la lecture du bucket et sur le pool Postgres, tel que leur somme avec
les 90 s du VLM reste sous le bail, avec une spec où chacun ne répond pas.

## À reprendre quand

Une requête `POST /shelf-photos/{id}/scan` dépasse 2 min dans les logs, ou un envoi reste en
`SCAN_IN_PROGRESS`.
