# ADR NNNN — Décision, énoncée comme telle

<!-- Squelette à copier. Le numéro 0000 est réservé à ce fichier et n'est jamais une décision.
     Le titre énonce la décision : « Persister dans Postgres managé (Neon) », pas « Choix de la
     base ». Un refus s'écrit aussi : « Ne pas adopter X pour Y ».
     Quatre sections, toutes attendues ; une section sans contenu porte « s.o. » et sa raison.
     Visée : une page à une page et demie. L'étude et les critères pondérés restent dans l'issue. -->

Statut : accepté · Date : AAAA-MM-JJ · Issue : #NN · Liée à l'ADR NNNN (sujet)

## Contexte

Le problème et les forces en jeu : conditions réelles d'usage, volumétrie, budget, contraintes déjà
actées, ce qui déclenche la décision maintenant. Assez pour qu'un lecteur comprenne sans ouvrir
l'issue — l'issue reste là pour qui veut le détail.

## Décision

À la voix active, une seule décision, vérifiable dans le code : quelqu'un doit pouvoir dire si un
fichier donné la respecte. « Améliorer la robustesse » est un but, pas une décision. Préciser le
périmètre (MVP, phase, réversibilité prévue).

## Conséquences

Ce qui change maintenant que la décision tient, dans les deux sens : ce qu'on doit faire, ce qu'on
n'a plus à faire, ce qui devient plus difficile, la dette acceptée, la rule créée ou modifiée. Des
conséquences toutes positives veulent dire que le compromis n'est pas encore trouvé.

### Ce qui la rouvrirait

Le seuil mesurable qui ferait changer d'option, et vers laquelle. Sans seuil, la décision n'est pas
révisable — elle est juste subie.

## Alternatives écartées

Chaque option réellement sur la table, statu quo compris : ce qui la rendait attirante, et
l'objection qui l'a écartée. Ce qu'il faut pour ne pas rouvrir la question, pas plus — l'analyse
complète est dans l'issue. Une option que personne n'aurait défendue n'est pas une alternative.
