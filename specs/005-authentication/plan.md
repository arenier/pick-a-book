# Implementation Plan: Authentification

**Branch**: `005-authentication` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-authentication/spec.md`

## Summary

L'application se ferme : on se connecte avec Google une fois par appareil, puis l'API le reconnaît par une session. Le front
et l'API passent d'abord à une adresse commune, sans quoi le cookie ne tient pas.

- **Une adresse** : Firebase Hosting sert le front et relaie `/api/**` (ADR 0016).
- **Une session en base** : cookie `__session`, empreintes seules, effet immédiat d'une déconnexion (ADR 0017).
- **Fermé par défaut** : une garde globale, et un test qui énumère toutes les routes (research § 6).
- **Un contexte `access`** pour ces règles et leurs tables (ADR 0018, proposé avec ce plan).

**Livraison en quatre PR**, chacune déployable seule :

1. **La nouvelle adresse** : site Hosting, préfixe `/api`, relais en développement, publication du front, page de renvoi à
   l'ancienne adresse, cache privé par défaut, **images revérifiées** (FR-016), analyses de plus de 60 secondes (FR-017,
   FR-018). Les secrets sont créés vides.
2. **La connexion côté API** : contexte `access`, tables, Google et son double, routes d'accès, avec dès maintenant la
   reconnaissance de l'appareil et le refus **sur ces routes**. Le contenu reste ouvert.
3. **Les écrans** : connexion, attente, accès, photo gardée. L'écran demande la connexion ; l'API répond encore à qui
   l'appelle directement.
4. **La fermeture** : le refus étendu à toutes les routes, la limite par session, et le refus de redéployer une version
   d'avant (US2, FR-001 à FR-003, FR-020). Petite exprès : c'est elle qui protège, et elle se relit seule.

Les images changent de règle de cache **en même temps que d'adresse** : sinon, celles vues entre la PR 1 et la PR 4 resteraient
un an dans le navigateur, sans contrôle.

L'application n'est protégée **qu'après la PR 4**. La spec 006 n'arrive pas avant.

## Technical Context

**Language/Version**: TypeScript strict, Node.js (version de `mise.toml`) ; React 19.

**Primary Dependencies**: une nouvelle, `openid-client` v6 (research § 2). Provider Terraform `google-beta`.

**Storage**: Postgres, deux tables (`access_sessions`, `access_sign_in_attempts`), une migration générée.

**Testing**: Vitest. Domaine et use cases sur des doubles ; dépôts contre le Postgres du compose ; Google contre un faux
serveur OpenID local ; gardes et routes en vrai HTTP ; écrans par rôle et nom accessible ; `terraform test`.

**Target Platform**: Firebase Hosting, API sur Cloud Run (`europe-west1`) ; navigateur mobile.

**Project Type**: application web ; un contexte, une slice et un outil nouveaux.

**Performance Goals**: moins de 100 ms ajoutées par requête, application réveillée (SC-006) ; nouvel appareil en moins de
15 secondes (SC-003).

**Constraints**: réponse coupée à 60 secondes ; un seul cookie relayé ; aucun `GET` qui modifie le contenu ; ni preuve de
session ni adresse de compte dans le dépôt, les journaux ou une sauvegarde.

**Scale/Scope**: un utilisateur, quelques appareils.

**Design Brief**: [design-brief.md](design-brief.md), confirmé le 2026-12-25. Trois écrans, aucun composant nouveau dans
`libs/shared/ui`. Le bouton de Google vit dans la slice : il porte sa marque, pas notre système (research § 10).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe | Application |
|---|---|
| I. TDD | Chaque règle, garde et module Terraform part d'un test rouge. Un refus prouve que rien n'a été écrit ni dépensé. |
| II. Hexagonal | Durées, usage unique et comptes dans `access/domain` ; Google et SQL derrière des ports ; cookie et gardes dans `apps/api`. Les contextes du livre n'importent pas `access`. |
| III. Typage prouvé | Échecs en `Err` à `kind` ; réponses de Google prouvées ; état d'accès du front en union. |
| IV. Outillage unique | Vite relaie en développement. `openid-client` est une dépendance d'exécution. |
| V. Langues | Textes dans `features/access/i18n/{fr,en}.json` ; l'API rend des codes. |

**ADR** : 0016 et 0017 sont appliqués. Le découpage en contextes (ADR 0010) n'en prévoyait pas pour l'accès :
l'[ADR 0018](../../docs/adr/0018-contexte-access.md) le propose. Il est accepté si la PR de ce plan est mergée.

Aucune violation.

**Post-Phase 1 re-check** : le détail d'un envoi gagne un champ (`analysing`), donc le port de `recognition`, son double et la
copie du contrat dans le front suivent. Gate au vert, sous réserve de l'ADR 0018.

## Project Structure

### Documentation (this feature)

```text
specs/005-authentication/
├── spec.md, design-brief.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/access-api.md
├── checklists/requirements.md
└── tasks.md                    # /speckit-tasks
```

### Source Code (repository root)

```text
libs/access/                    # PR 2
├── domain/                     # session, connexion en cours, comptes autorisés, ports
├── application/                # reconnaître, commencer, terminer, déconnecter
└── infrastructure/             # Drizzle et migration, Google, double, empreintes
libs/recognition/               # `analysing` dans le détail d'un envoi (PR 1)
apps/api/src/
├── http/                       # préfixe, cache privé (PR 1) ; limite par session (PR 4)
├── access/                     # routes, cookie, câblage, les quatre gardes et leur ordre (PR 2, étendues en PR 4)
├── config/, logging/           # variables, SENSITIVE_KEYS (PR 2)
└── recognition/                # ETag des images (PR 1)
apps/web/
├── vite.config.mts             # relais de /api, liens depuis la racine (PR 1)
└── src/
    ├── app/                    # renvoi depuis firebaseapp.com (PR 1) ; état d'accès, 401, route #/acces (PR 3)
    └── features/
        ├── access/             # connexion, accès, photo gardée (PR 3)
        └── photo-upload/, upload-history/   # attente après 60 s (PR 1), photo rendue (PR 3)
tools/site-publisher/           # publication sur Hosting (PR 1)
tools/db-backup/                # tables exclues de la sauvegarde (PR 2)
infra/modules/firebase-site/    # PR 1
infra/envs/prod-identities/     # Firebase, droits de la CI (PR 1, à la main)
.github/workflows/deploy.yml    # publication, contrôles par la nouvelle adresse (PR 1) ; refus d'une version ouverte (PR 4)
```

**Structure Decision**: un contexte de plus (ADR 0018), un outil de plus (research § 11). `libs/shared` ne bouge pas.

**Jumeaux** : `infra/README.md`, `CLAUDE.md` (CORS, routage par fragment, contextes), `.env.example`, `docker-compose.yml`,
`.config/wt.toml`, les manifestes des Dockerfiles, `module-boundaries.md`, `PRODUCT.md`, et la constitution (« Cloud Run +
bucket ») par `/speckit-constitution`.

## Ce que l'auteur fait à la main

| Quand | Quoi |
|---|---|
| Avant la PR 1 | Accepter d'ajouter Firebase au projet Google : **c'est définitif**. Le nom de l'adresse est vérifié aussitôt. |
| PR 1 | Appliquer `infra/envs/prod-identities`, puis relire le plan du déploiement. |
| Avant de déployer la PR 2 | Créer le client de connexion dans la console Google ; mettre son identifiant, son secret et la liste des comptes dans Secret Manager. |
| Après la PR 4 | Les vérifications de [quickstart § 4](quickstart.md). |

## Risques et points ouverts

| Point | Effet si la réponse est défavorable | Quand le régler |
|---|---|---|
| `pick-a-book.web.app` déjà pris | Choisir un autre nom ; rien d'autre ne change | Avant la PR 1 |
| Hosting ne relaierait pas `Origin` | Exiger à la place un en-tête à nous sur les requêtes qui modifient | PR 1 |
| Hosting ne relaierait pas `If-None-Match` ou le 304 | Les images sont relues à chaque affichage : plus lent, et plus de quota consommé ; l'accès reste protégé | PR 1 |
| Le cookie dans Safari et Chrome, jamais essayé | Sans lui, la décision de l'ADR 0016 est à revoir | PR 2 déployée, avant d'écrire les écrans |
| La photo gardée perdue par Safari | Le message prévu ; reprendre la photo | PR 3 |
| Coupure entre la publication de l'API et celle du front, une minute environ | Si le front ne se publie pas, l'ancien reste cassé jusqu'à une relance | PR 1 |
| De la PR 1 à la PR 4, la limite par adresse voit tout le monde derrière Hosting | Un inconnu peut épuiser les 10 écritures par minute de l'utilisateur | Accepté : passager |
| `infra/modules/project` dit le projet Google partagé avec d'autres services, l'ADR 0016 dit que non | Firebase s'ajouterait aussi pour eux | Relever les services avant l'ajout, corriger le commentaire (PR 1) |
| Un inconnu sature le seau commun | Une nouvelle connexion attend ; les appareils reconnus, non | Accepté (ADR 0016) |
