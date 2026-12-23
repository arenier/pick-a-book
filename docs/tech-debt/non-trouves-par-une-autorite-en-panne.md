# Des « non trouvés » enregistrés à cause d'une autorité en panne ne sont pas repris

Ouverte par la revue de la PR #106 (spec 003, réconciliation).

## Constat

Avant la PR #106, une autorité de la BnF qui ne répondait pas pouvait donner un « non trouvé ». Ce statut
est définitif : la relance ne reprend que les « non vérifiés » (FR-014). Les livres déjà enregistrés
ainsi le restent, même si la BnF les connaît. Leur nombre n'est pas connu, et l'échec de l'autorité n'a
pas été conservé : rien ne distingue ces lignes d'un vrai « non trouvé ». Un indice seulement : une
notice examinée dont le titre passe le seuil (`title_score`) mais pas l'auteur (`author_score`).

## Pourquoi on a reporté

Reprendre un statut définitif demande une reprise de données, hors du périmètre d'une correction de
règle. L'état de la base de production n'a pas été consulté.

## Ce qu'il faudrait faire

Compter les « non trouvés » antérieurs au déploiement de la PR #106 qui portent cet indice. S'il y en a,
enregistrer pour eux une nouvelle tentative, sans effacer l'ancienne.

## À reprendre quand

Un livre que la BnF connaît sous un autre nom d'auteur s'affiche « non trouvé » dans un envoi antérieur
au déploiement de la PR #106.
