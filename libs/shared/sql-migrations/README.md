# shared-sql-migrations

Applique un dossier de migrations Drizzle sous un verrou consultatif partagé, avec la table de suivi propre à chaque contexte (spec 003, research §8). Ne connaît aucune table : le schéma et les fichiers de migration restent dans l'`infrastructure` de chaque contexte.
