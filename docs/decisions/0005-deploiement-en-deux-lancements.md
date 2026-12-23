# Décision — le déploiement se fait en un ou deux lancements

> **Niveau inférieur, pas un ADR.** L'[ADR 0015](../adr/0015-deploiement-par-la-ci-wif-et-apply-approuve.md)
> fixe l'authentification, les trois identités et « l'`apply` applique le plan relu ». Cette note dit
> comment le workflow laisse le temps de le relire. Elle se révise sans nouvel ADR.

## Statut

**Décidé le 2026-12-24**, avec le workflow [`deploy.yml`](../../.github/workflows/deploy.yml).

## Constat

L'ADR 0015 décrit un seul déclenchement qui enchaîne `plan` puis `apply`. L'accord y précède le plan :
personne ne peut l'avoir lu, alors que [`infra.md`](../../.claude/rules/infra.md) interdit un `apply`
sans `plan` relu (question posée dans l'issue #95).

## Décision

Le même workflow se lance une ou deux fois, sur le modèle du déploiement de staging de qualineo :

1. **Premier lancement** : il planifie. Plan vide, il déploie. Plan avec changements, il s'arrête en
   vert sans rien toucher et donne le nom du plan à lire.
2. **Second lancement**, avec ce nom dans `apply_plan` : il applique **ce fichier**, puis déploie.

Trois écarts avec le modèle, chacun imposé par ce dépôt :

| Chez qualineo | Ici | Pourquoi |
|---|---|---|
| Le second lancement refait un plan et l'applique | Il applique le fichier du premier | ADR 0015, point 2 : ce qui s'exécute est ce qui a été lu |
| Le plan est affiché dans le résumé du run, et passe par un artefact | Le résumé ne montre que les adresses et les actions ; le plan est dans le bucket d'état | Le dépôt est public |
| L'image vient d'un workflow de build séparé | Elle est construite dans le déploiement, une fois par commit | Un seul environnement : rien à promouvoir |

**Les images se construisent sur le runner, pas par Cloud Build.** Dans ce projet, Cloud Build tourne
sous le compte Compute par défaut, qui est `editor` du projet : pouvoir lancer un build, ce serait
pouvoir lire l'état. `yarn deploy:api` garde Cloud Build, avec les droits de la personne qui le lance.

**L'identité de `plan` reçoit aussi `NEON_API_KEY` et l'adresse d'alerte.** L'ADR ne les prévoyait que
pour l'`apply`, mais Terraform interroge Neon dès le plan. Elles sont donc des secrets des deux
environnements, `prod-plan` et `prod-apply`.

## Ce qui la rouvrirait

- Un second contributeur : un relecteur requis sur l'environnement `prod-apply` (ADR 0015, conditions
  de bascule) rendrait le second lancement inutile.
- Un second environnement : le workflow deviendrait réutilisable, appelé une fois par environnement.
