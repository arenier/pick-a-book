# `undici` est forcé en 7.30.5 à la place de la version de Nx

## Constat

Nx 23.3.3 demande `undici` 7.29.0 à l'exact. Cette version a des failles connues, dont plusieurs
élevées, toutes corrigées à partir de la 7.30.1. `package.json` la remplace donc par la 7.30.5, dans
`resolutions`. Nx ne s'en sert que pour ses appels HTTP derrière un proxy : c'est un outil de
développement, absent de l'image de l'API.

L'entrée ne vise que `undici@npm:7.29.0`. Quand Nx demandera une autre version, elle ne s'appliquera
plus, sans erreur ni avertissement : il restera une ligne morte dans `package.json`.

## Pourquoi reporté

La correction appartient à Nx. Au 2026-12-30, la 23.3.3 est la version visée et garde la 7.29.0.

## Ce qu'il faudrait faire

Retirer l'entrée `undici@npm:7.29.0` de `resolutions`, lancer `yarn install`, puis vérifier avec
`yarn npm audit --all --recursive` qu'aucun avis ne porte sur l'`undici` de Nx.

## À quel signal la reprendre

La prochaine montée de Nx (`yarn nx migrate`).
