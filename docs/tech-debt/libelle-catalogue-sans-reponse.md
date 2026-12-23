# Le libellé « le catalogue n'a pas répondu » est provisoire

Ouverte par la revue de la PR #104 (spec 003, écran de réconciliation).

## Constat

Le [brief d'écran](../../specs/003-bibliographic-reconciliation/design-brief.md) (§7) laisse ouvert le
libellé exact de cette phrase, à fixer par une passe `/impeccable clarify`. Celui des catalogues
(clé `unavailable` de `apps/web/src/features/reconciliation/i18n/{fr,en}.json`) a été écrit sans
cette passe, et aucune tâche de la spec ne la programme.

`reconciliation-summary.tsx` affiche la même phrase dans trois cas : un livre que le catalogue n'a
pas pu juger, un appel à l'API sans réponse (`offline`) et une réponse inattendue (`unexpected`).
Téléphone hors ligne, l'écran dit donc que la BnF n'a pas répondu, alors qu'elle n'a pas été jointe.

## Pourquoi on a reporté

Le brief demande de ne pas trancher ce texte en codant. Le comportement, lui, est celui qu'il décrit
(§5) : les livres restent affichés, « non vérifiés », et la phrase se distingue d'« inconnu du
catalogue ».

## Ce qu'il faudrait faire

Passer `/impeccable clarify` sur la phrase, dans `fr.json` et `en.json` ensemble, en décidant si une
coupure réseau mérite la sienne ; un texte de plus passe d'abord par le brief et la spec. Mettre à
jour `reconciled-book-list.statuses.spec.tsx`, puis retirer ce libellé des points ouverts du brief.

## À reprendre quand

La PR de T064 (US4) pose le bouton « Relancer la vérification » sous cette phrase : les deux se
lisent ensemble.
