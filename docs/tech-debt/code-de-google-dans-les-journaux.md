# Le code de connexion de Google reste dans les journaux de Cloud Run

Ouverte par la revue de la PR #139 (spec 005, connexion côté API).

## Constat

Google renvoie le navigateur sur `/api/sign-in/callback` avec un code dans l'adresse. Les journaux de l'API n'en gardent que
le chemin, mais ceux que Cloud Run écrit lui-même gardent l'adresse entière de chaque requête (relevé en production le
25/12/2026).

## Pourquoi on a reporté

Ce code ne sert qu'une fois, dans les minutes qui suivent, et seulement avec le secret du client et le vérificateur PKCE, que
les journaux n'ont pas ([research §2](../../specs/005-authentication/research.md)). Seul le propriétaire du projet Google lit
ces journaux.

## Ce qu'il faudrait faire

Exclure de Cloud Logging les requêtes de cette route : un filtre d'exclusion, en Terraform, sur le chemin du retour. On y perd
la trace des retours de connexion côté Cloud Run ; celle de l'API reste, sans la requête.

## À reprendre quand

Une autre personne reçoit un accès aux journaux du projet, ou ils sont exportés ailleurs.
