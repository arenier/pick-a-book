# L'enregistrement du contrôleur dans le module de production n'est pas testé

Ouverte par la revue CodeRabbit de la PR #91 (rules du back).

## Constat

Les specs HTTP de `apps/api` montent le contrôleur directement (`testing/running-api.ts`), sans
`RecognitionModule`. `recognition.module.spec.ts` construit le module mais ne vérifie que sa
fermeture (`onApplicationShutdown`). Retirer `ShelfPhotosController` de `RecognitionModule` ne
ferait échouer aucune spec : seul le démarrage réel de l'API le montrerait.

## Pourquoi on a reporté

Relevé en relisant une rule de tests. Construire le module de production en spec demande ses
adapters réels ou leur remplacement par port, ce qui sort d'une PR de rules.

## Ce qu'il faudrait faire

Une spec qui construit `RecognitionModule` avec ses ports remplacés par les doubles de `testing/`
(`overrideProvider`), puis vérifie qu'une route répond — le câblage réel, sans réseau.

## À reprendre quand

Le module gagne un contrôleur ou un provider, ou la prochaine PR qui touche à
`recognition.module.ts`.
