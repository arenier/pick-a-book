# `undici` est forcé en 7.30.5 à la place de la version de Nx

## Constat

Nx 24.2.1 demande `undici` 7.30.1 à l'exact. Cette version a des failles connues, dont plusieurs
élevées, et les dernières ne sont corrigées qu'en 7.30.4. `package.json` la remplace donc par la
7.30.5, dans `resolutions`. Nx ne s'en sert que pour ses appels HTTP derrière un proxy : c'est un
outil de développement, absent de l'image de l'API.

L'entrée ne vise que `undici@npm:7.30.1`. Quand Nx demandera une autre version, elle ne s'appliquera
plus, sans erreur ni avertissement : il restera une ligne morte dans `package.json`.

Renovate lit cette entrée comme une dépendance ordinaire. Une alerte sur une autre copie d'`undici` lui a
fait proposer la 8.12.2 (PR #146), une majeure que Nx ne demande pas. Une règle de
`.github/renovate.json5` garde donc l'entrée en 7.x, avec deux limites, vues en rejouant Renovate 45.60.1
à blanc :

- tant qu'une alerte corrigée en 8.x est ouverte sur une autre copie, Renovate ne propose **rien** pour
  l'entrée, pas même un correctif 7.x : la ligne 7 se suit alors à la main ;
- si la version forcée a elle-même une faille connue d'OSV au même moment, la majeure revient : ne pas la
  fusionner, et prendre à la main le correctif 7.x.

## Pourquoi reporté

La correction appartient à Nx. Nx 23.3.3 demandait la 7.29.0 ; au 2026-12-30, la 24.2.1,
dernière version publiée, demande encore la 7.30.1.

## Ce qu'il faudrait faire

Retirer l'entrée `undici@npm:7.30.1` de `resolutions` et la règle `undici` de `.github/renovate.json5`,
puis lancer `yarn install`, à condition que Nx demande au moins la 7.30.4. Entre la 7.30.1 et la 7.30.3,
garder une entrée, sur la nouvelle version.

`yarn npm audit` ne suffit pas pour en juger : au 2026-12-30, les avis corrigés par la 7.30.4 sont
publiés par le dépôt d'`undici`, mais absents de la base d'avis de GitHub, qui dit la 7.30.1 saine.

## À quel signal la reprendre

La prochaine montée de Nx (`yarn nx migrate`), une nouvelle faille publiée par le dépôt d'`undici` pour la
ligne 7, ou une PR de Renovate qui passe cette entrée en 8.x.
