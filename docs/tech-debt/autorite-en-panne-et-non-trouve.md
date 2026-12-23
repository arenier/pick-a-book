# Une autorité qui ne répond pas peut donner un « non trouvé » définitif

Ouverte par la revue de la PR #102 (spec 003, réconciliation).

## Constat

Quand le titre d'une notice correspond mais pas l'auteur lu, la cascade demande les formes rejetées de
l'autorité BnF. Si cet appel échoue (panne, réponse illisible, délai propre à la requête), la notice est
écartée, et le livre peut finir « non trouvé », définitivement. Deux textes se contredisent :

- la [research §5.4](../../specs/003-bibliographic-reconciliation/research.md) l'accepte : « un échec de
  cet appel n'est pas « non vérifié » » ;
- [`bibliography.md`](../../.claude/rules/backend/bibliography.md) l'interdit : jamais « non trouvé » sur
  un livre dont un appel à la BnF a échoué.

Le code suit la research. Seule l'échéance globale donne « non vérifié ».

## Pourquoi on a reporté

Choisir entre les deux textes est une décision, pas une correction.

## Ce qu'il faudrait faire

Suivre la règle : si une autorité n'a pas répondu et que rien d'autre n'est trouvé, le livre est « non
vérifié », donc relançable. Le coût est faible : l'appel n'a lieu que pour un titre qui correspond déjà.
Corriger la research §5.4 dans le même changement.

## À reprendre quand

La règle est tranchée, ou un livre à l'auteur translittéré ressort « non trouvé » alors que la BnF le
connaît.
