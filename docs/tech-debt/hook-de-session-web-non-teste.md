# Le hook de session web n'a pas de test

## Constat

`.claude/hooks/session-start.sh` prépare une session Claude Code on the web : toolchain lue dans
`mise.toml`, `yarn install`, `.env`, plugins de `.claude/settings.json`. Aucun test ne le couvre, et
la CI ne l'exécute pas. Un défaut n'y prévient personne : jusqu'à la PR #99, il n'ajoutait que la
première marketplace déclarée, si bien qu'impeccable ne s'installait jamais sur le web. Seul un
avertissement le signalait, au démarrage d'une session.

Constaté encore le 2026-12-20, après la PR #99 : sur une session web, le hook a bien posé la
toolchain (Node 26.5.1 présent), mais aucun plugin n'était installé (ni impeccable, ni ceux
d'`adri-skills`) et leurs skills manquaient à la session. `claude plugin marketplace add
'pbakaus/impeccable#skill-v4.8.0'` puis `claude plugin install impeccable@impeccable`, lancés à la
main, ont réussi : la cause n'est pas dans la source déclarée. Les sorties du hook étant renvoyées
vers `/dev/null`, rien ne dit quelle commande a échoué ni pourquoi.

Le correctif de la PR #99 a été prouvé à la main : la section « Claude plugins » a été rejouée avec
un faux `claude` qui enregistre ses appels, avant et après, sur les réglages du dépôt et sur des
sources de chaque type. Ce rejeu n'est pas versionné.

## Pourquoi reporté

Le dépôt n'a aucun harnais pour les scripts de `.claude/hooks/` : ni test shell, ni projet Nx qui
les porte. En créer un dépasse un correctif d'une boucle.

## Ce qu'il faudrait faire

Sortir la lecture de `.claude/settings.json` (sources de marketplace, plugins activés) dans un
module testé par Vitest, que le hook appelle. Une spec y couvre chaque type de source et une entrée
invalide. Ajouter un job de CI qui rejoue la section « Claude plugins » avec un faux `claude`.

## À quel signal la reprendre

Le prochain changement de la section « Claude plugins » du hook, ou de la forme des marketplaces
dans `.claude/settings.json`.
