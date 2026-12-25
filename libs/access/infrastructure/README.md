# access-infrastructure

Adapters du contexte `access` : Google par `openid-client`, connexion factice, secrets et empreintes (`node:crypto`), dépôts
Drizzle des sessions et des connexions en cours, et leur migration
([spec 005, research § 2 à 4](../../../specs/005-authentication/research.md)).

Google est testé contre un faux serveur OpenID local, en vrai HTTP ; rien ici ne prouve que Google accepte notre client. Les
specs des dépôts créent chacune leur base sur le Postgres de `docker compose`, puis la suppriment.
