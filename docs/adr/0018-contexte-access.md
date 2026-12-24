# ADR 0018 — Ajouter un contexte `access` pour la connexion et les sessions

Statut : accepté · Date : 2026-12-25 · Issue : [#127](https://github.com/arenier/pick-a-book/issues/127) · Complète l'ADR
[0010](0010-decoupage-bounded-contexts.md) (découpage) pour l'ADR [0017](0017-connexion-google-et-session-par-cookie.md)

## Contexte

L'ADR 0017 fait entrer dans l'API des règles (durée d'une session, connexion à usage unique, comptes autorisés), deux
tables et un appel à Google. L'ADR 0010 ne prévoit que trois contextes, tous tournés vers le livre. Or `apps/api` ne porte
ni règle, ni SQL, ni adapter (ADR [0003](0003-orchestration-sans-event-bus.md)), et `libs/shared` ne connaît aucune table.

## Décision

**La connexion et les sessions forment un contexte à part, `access`**, en trois libs (`domain`, `application`,
`infrastructure`), avec les mêmes règles de dépendance que les autres.

Son langage : un **compte autorisé**, une **connexion en cours**, une **session**. Il ne connaît ni livre, ni photo, ni
propriétaire du contenu.

## Conséquences

- Les règles d'accès se testent sans base ni réseau, et le lint empêche les contextes du livre d'en dépendre.
- Le cookie, les en-têtes et la garde des routes restent dans `apps/api` : c'est du HTTP.
- La rule [`module-boundaries.md`](../../.claude/rules/module-boundaries.md) nomme ce contexte dès maintenant ; le tag
  `context:access` et les manifestes copiés par les Dockerfiles arrivent avec les libs.
- Trois projets de plus, pour peu de code. C'est le prix de n'ouvrir aucune exception aux règles.

### Ce qui la rouvrirait

- Un service d'identité remplace la session (ADR 0017) → le contexte se réduit à un adapter, ou disparaît.
- Un second propriétaire → le lien entre compte et contenu est à placer, ici ou à côté.

## Alternatives écartées

- **Un module dans `apps/api`** : aucun projet de plus. Mais il y mettrait du SQL, des règles et un adapter, donc trois
  exceptions à des rules que le lint vérifie.
- **Une lib `libs/shared/access`** : une seule lib. Mais `shared` est importable par tous, y compris par les contextes du
  livre, qui n'ont pas à savoir qui est connecté.
- **Le mettre dans `curation`** : ce contexte porte les données personnelles de lecture. La connexion protège toute
  l'application, photos comprises.
