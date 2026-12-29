# La routine de revue charge les instructions de la PR qu'elle relit

## Constat

Une session de la routine [`pr-review`](../../routines/pr-review/README.md) démarre dans un clone placé
sur la branche de la PR relue, que son auteur contrôle. Relevé par la routine elle-même le 2026-12-29, dans
sa revue de la PR #137 :

- le `CLAUDE.md` et des rules de cette branche sont chargés dans le contexte, présentés comme des
  instructions prioritaires ;
- les skills et les agents de son `.claude/` sont proposés à la session ;
- un message de démarrage indique que les hooks de `.claude/settings.json` ne s'exécutent pas. Un seul run
  l'a montré : ce n'est pas une garantie.

Une PR malveillante peut donc parler à une session qui a de quoi écrire sur GitHub sous le compte du
propriétaire. L'amorçage n'autorise qu'un commentaire et l'agent a pour consigne d'ignorer ces textes, mais
rien de technique ne l'impose.

## Pourquoi reporté

C'est la plateforme des routines qui place le clone et charge ces fichiers, avant l'amorçage : rien dans ce
dépôt ne l'empêche. Le label `claude` ne se pose qu'à la main, et les PR viennent aujourd'hui de l'auteur du
dépôt ou de Renovate.

## Ce qu'il faudrait faire

Faire démarrer la session hors de la branche relue : retirer `arenier/pick-a-book` des `sources` de la
routine, et faire lire la PR à l'agent par l'API ou dans un clone qu'il fait lui-même. À essayer d'abord : le
déclencheur peut exiger ce dépôt parmi les sources.

En attendant, lire `CLAUDE.md` et `.claude/**` dans le diff d'une PR externe avant de poser le label.

## À quel signal la reprendre

La première PR d'un contributeur externe, ou la remise du déclencheur d'ouverture.
