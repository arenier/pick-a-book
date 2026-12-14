# Trois routes de l'API renvoient le DTO du use case tel quel

Ouverte par la revue CodeRabbit de la PR #91 (rules du back).

## Constat

[`controllers.md`](../../.claude/rules/backend/controllers.md) demande qu'une réponse HTTP soit
reconstruite champ par champ depuis le DTO. Dans `apps/api/src/recognition/shelf-photos.controller.ts`,
seul `POST /shelf-photos` le fait (`{ id }`). `GET /shelf-photos`, `GET /shelf-photos/:id` et
`POST /shelf-photos/:id/scan` passent par `orRespondWithError`, qui renvoie `result.value` tel quel :
un champ ajouté un jour au DTO d'un use case part au client sans que personne l'ait décidé.

## Pourquoi on a reporté

La règle est arrivée par une PR de rules, qui ne touchait pas au code de l'API. Aujourd'hui, les
DTO renvoyés ne portent que ce que le contrat expose : rien ne fuit encore.

## Ce qu'il faudrait faire

Une fonction de réponse par route, qui recopie champ par champ ce que le contrat
(`specs/*/contracts/`) promet, et une spec HTTP par route qui vérifie qu'un champ ajouté au DTO
n'apparaît pas dans le corps.

## À reprendre quand

Un DTO de `recognition` gagne un champ que le contrat n'expose pas, ou la prochaine PR qui touche à
l'une de ces trois routes.
