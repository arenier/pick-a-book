# Les autres appels du front attendent sans délai

Ouverte par la revue de la PR #104 (spec 003, écran de réconciliation).

## Constat

`features/photo-upload/api/scan-shelf-photo.ts` et `features/upload-history/api/http.ts` appellent
`fetch` sans `signal`. Si l'API garde la requête sans répondre, l'écran attend aussi longtemps que
le navigateur le décide, alors que toute attente doit avoir une sortie
([`loading-states.md`](../../.claude/rules/frontend/loading-states.md)). Les appels de la slice
`reconciliation`, eux, abandonnent après 30 s.

## Pourquoi on a reporté

Ces appels n'ont pas de durée de référence : le contrat de la réconciliation borne la sienne à 20 s,
aucun ne borne l'envoi de 20 Mo sur un réseau mobile ni l'analyse, qui n'a pas de délai côté API
non plus ([`analyses-sans-delai.md`](analyses-sans-delai.md)). Un délai trop court abandonnerait une
analyse déjà payée. Ces deux slices sont aussi hors de la PR.

## Ce qu'il faudrait faire

1. Fixer un délai par appel : lecture de l'historique, envoi de la photo, analyse (au-dessus du
   délai que l'API se donnera).
2. Le poser par `AbortSignal.timeout`, injectable comme `timeoutMs` dans
   `features/reconciliation/api/reconciliation-api.ts`, avec une spec où le serveur ne répond jamais.
3. Dire si une analyse abandonnée se présente comme une coupure (`offline`) ou à part : la photo est
   conservée, et l'analyse peut aboutir après coup.

## À reprendre quand

L'appel au scanner reçoit son délai (`analyses-sans-delai.md`), ou un écran d'envoi ou d'historique
reste en attente sans finir.
