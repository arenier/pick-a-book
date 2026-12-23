# Le plafond de requêtes vers la BnF vaut par instance

Ouverte par la revue de la PR #103 (spec 003, réconciliation).

## Constat

L'[ADR 0014](../adr/0014-referentiel-bibliographique-bnf.md) fixe 4 requêtes en parallèle au plus vers
la BnF. `ReconcileDetectedBooksUseCase` partage ces 4 places entre toutes ses réconciliations, mais en
mémoire : chaque instance Cloud Run a les siennes. Le service peut en avoir 3
(`max_instances`, `infra/modules/cloud-run-service`), donc 12 requêtes simultanées dans le pire cas.

Si la BnF limite l'API, rien ne ralentit celle-ci : un 429 est un `unavailable` (`fetchSru`), donc
`RequestLimiter` retente la requête une fois, dès qu'une place se libère et sans lire `Retry-After`.
C'est la règle de la [research §7](../../specs/003-bibliographic-reconciliation/research.md) pour tout
`unavailable`. Chaque requête refusée peut ainsi partir deux fois, et le livre finit « non vérifié »
si la seconde est refusée aussi.

## Pourquoi on a reporté

Il faut plusieurs réconciliations simultanées et assez de trafic pour que Cloud Run démarre une
seconde instance : hors de portée d'un propriétaire unique et de 20 à 200 photos par mois. Un plafond
commun demande un état partagé entre instances (Postgres, faute d'autre service), un coût sans
bénéfice mesurable aujourd'hui.

La nouvelle tentative suit la research §7, qui ne distingue pas le 429 d'une panne. Le dépôt ne
consigne aucun 429 de la BnF : on ne sait ni à quel débit elle limite, ni si elle envoie `Retry-After`.

## Ce qu'il faudrait faire

Borner les requêtes pour le service entier : un verrou consultatif Postgres par place, ou une seule
instance si le trafic le permet. Sans garder de transaction ouverte pendant l'appel à la BnF
([`transactions.md`](../../.claude/rules/backend/transactions.md)).

Pour le 429, amender d'abord la research §7 : ne pas retenter, ou attendre `Retry-After` quand il
tient dans l'échéance de 18 s.

## À reprendre quand

La BnF répond des 429, ou Cloud Run fait tourner plusieurs instances de l'API en usage normal.
