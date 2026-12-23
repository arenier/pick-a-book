# Deux réconciliations de la même analyse posent deux fois les mêmes questions

Ouverte par la revue de la PR #103 (spec 003, réconciliation).

## Constat

`ReconcileDetectedBooksUseCase` lit l'état conservé une seule fois, au départ. Un second `POST` sur une
analyse déjà en cours de réconciliation redemande donc à la BnF tous les livres que le premier n'a pas
encore jugés. Le cas arrive en usage normal : l'utilisateur quitte l'écran pendant la réconciliation,
puis ouvre le détail de l'envoi ; le `GET` rend des livres `pending`, et le client enchaîne un `POST`
([contrat §2](../../specs/003-bibliographic-reconciliation/contracts/reconciliation-api.md)).

Les deux réconciliations se partagent les 4 places de l'instance : chacune ralentit l'autre et peut
atteindre l'échéance de 18 s. Des livres finissent alors « non vérifiés », et la relance les reprend.
Aucune donnée n'est fausse : une seule tentative définitive est conservée par livre, et les deux
réponses rendent le verdict conservé.

## Pourquoi on a reporté

La [research §3](../../specs/003-bibliographic-reconciliation/research.md) décrit deux appels simultanés
comme deux réconciliations dont la base départage les verdicts. Les réunir change ce comportement, donc
la spec d'abord. La preuve de cette course en HTTP repose aussi sur deux réconciliations dans la même
instance : il faudrait la refaire sur deux instances, où la course demeure.

## Ce qu'il faudrait faire

Rattacher le second appel à la réconciliation en cours du même `scanRef`, gardée en mémoire par
l'instance le temps qu'elle dure, et oubliée à sa fin, réussie ou non. Entre instances, l'index unique
partiel continue de départager.

## À reprendre quand

Des livres « non vérifiés » pour `timeout` apparaissent dans `reconciliation_attempts` sur une analyse
réconciliée deux fois à moins de 18 s d'écart, ou le plafond par instance
([`plafond-bnf-par-instance.md`](plafond-bnf-par-instance.md)) est repris.
