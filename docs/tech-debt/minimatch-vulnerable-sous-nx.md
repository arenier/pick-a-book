# `minimatch` a deux avis ouverts sous Nx

## Constat

Nx 24.2.1 demande `minimatch` 11.0.8 à l'exact. Cette version a deux avis ouverts, relevés le 2026-12-30 :

- GHSA-p9q2-3w37-w9wr (moyen), un déni de service à la lecture d'un motif, corrigé en 11.0.25 ;
- GHSA-3924-r96c-gp9w (faible), qui touche les versions 11.0.6 à 11.0.9.

`typescript-eslint`, que Nx entraîne aussi, reçoit la 11.0.22 : le premier avis la concerne.

Il faudrait un motif piégé pour en profiter. Ces copies ne lisent que les motifs de nos propres fichiers,
sur un poste de développement ou en CI, et aucune n'est dans l'image de l'API.

## Pourquoi reporté

Le 2026-12-30, les versions corrigées avaient moins de 7 jours, l'âge demandé avant d'entrer dans le
dépôt. Forcer la copie de Nx ajouterait une seconde entrée à `resolutions`, à suivre à la main comme
celle d'[`undici`](undici-force-pour-nx.md), pour un risque très faible.

## Ce qu'il faudrait faire

- **La copie de `typescript-eslint`** : rien à écrire, le rafraîchissement mensuel de `yarn.lock` la monte.
  Vérifier qu'elle passe au moins en 11.0.25.
- **La copie de Nx** : vérifier la version qu'il demande après sa prochaine montée. La forcer par
  `resolutions` si un avis touche des motifs que nous n'écrivons pas nous-mêmes.

## À quel signal la reprendre

Le prochain rafraîchissement mensuel de `yarn.lock`, pour la copie de `typescript-eslint` ; la prochaine
montée de Nx (`yarn nx migrate`), pour la sienne ; ou un nouvel avis élevé sur `minimatch`.
