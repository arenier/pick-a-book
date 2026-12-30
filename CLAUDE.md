# pick-a-book

Aide à la sélection de livres à partir d'une **photo d'étagère prise au téléphone** (usage :
ressourcerie) : extraction de couples `(auteur, titre)`, réconciliation contre un référentiel
bibliographique, enrichissement. Usage personnel, 20–200 photos/mois. Open source, hébergement
simple et peu coûteux.

## Décisions actées

Tranchées — ne pas les remettre en question sans nouvel ADR. Le *pourquoi* est dans `docs/adr/`.
Cette liste est l'index des ADR en vigueur : chaque ADR y ajoute sa ligne dans la PR qui le merge.

- **Stack** — Node/TypeScript, NestJS + React, monorepo Nx, **Yarn** (ligne 4.x, jamais Classic) ·
  [0001](docs/adr/0001-stack-et-monorepo-nx.md)
- **DDD complet**, hexagonal au back, feature-slice au front ·
  [0002](docs/adr/0002-ddd-et-architecture-hexagonale.md)
- **Orchestration** inter-contextes par un use case de `apps/api`. **Pas d'event bus** ·
  [0003](docs/adr/0003-orchestration-sans-event-bus.md)
- **Hébergement** Cloud Run + bucket (sauf le front : 0016) · [0004](docs/adr/0004-hebergement-cloud-run.md)
- **Front et API à la même adresse** — **Firebase Hosting** sert le front et relaie `/api/**` à Cloud Run ; réponse
  coupée à 60 s, un seul cookie relayé (`__session`), `Cache-Control` privé sur toute réponse de l'API ·
  [0016](docs/adr/0016-front-et-api-a-la-meme-adresse.md)
- **Authentification** — connexion **Google** une fois par appareil, comptes autorisés en configuration, puis session
  de l'API gardée en base (empreinte seule) et cookie `HttpOnly` ; toute route fermée par défaut (fermeture du
  contenu à construire, spec 005) · [0017](docs/adr/0017-connexion-google-et-session-par-cookie.md)
- **Reconnaissance** par VLM seul pour le MVP, derrière `ShelfScannerPort`. Le filet
  anti-hallucination est la réconciliation en aval, pas l'OCR ·
  [0005](docs/adr/0005-reconnaissance-livres-photo-etagere.md)
- **Persistance** Postgres managé (Neon), backup `pg_dump` versionné vers le bucket. La base quitte
  le bucket : plus de `max-instances=1`, le bucket redevient un simple object store (images, assets) ·
  [0006](docs/adr/0006-persistance-postgres-neon.md)
- **Build et test** — **Vite** pour les deux apps, **Vitest** partout. Ni webpack ni Jest ·
  [0007](docs/adr/0007-vite-et-vitest-outillage-unique.md)
- **Lint et format** — **oxlint** (strict) + **oxfmt**, écosystème Oxc. ESLint conservé pour les
  seules frontières de modules Nx · [0008](docs/adr/0008-lint-et-format-oxlint-oxfmt.md)
- **Infrastructure as code** — **Terraform** dans `infra/`, un module par ressource, testé
  (`terraform test`) avant d'être écrit · [0009](docs/adr/0009-outillage-iac-terraform.md)
- **Référentiel bibliographique** — catalogue général de la **BnF** (API SRU), seul juge de la
  réconciliation (appel critique) ; **Google Books** en complément d'enrichissement (appel toléré,
  ne remplit que les champs vides) ; éditions françaises, traductions comprises ; appariement en
  cascade piloté par `application`, verdict et regroupement par œuvre par une règle du domaine,
  seuils 0,85 ; score de réconciliation distinct de la confiance du VLM ; résultats des appels à
  la BnF stockés, ceux de Google Books jamais (ses conditions l'interdisent, spec 004) ·
  [0014](docs/adr/0014-referentiel-bibliographique-bnf.md)
- **Internationalisation** de `apps/web` — **i18next** + react-i18next, français (source) et anglais,
  langue du navigateur avec repli sur le français, un catalogue par slice. L'API ne renvoie jamais
  de texte destiné à l'utilisateur · [0011](docs/adr/0011-internationalisation-de-l-interface.md)
- **Design system** de `apps/web` — **shadcn/ui** sur Radix et **Tailwind 4**, composants copiés dans
  `libs/shared/ui` et mis aux normes du dépôt ; palette neutre, Literata pour les titres de livres,
  mode sombre qui suit le système · [0012](docs/adr/0012-design-system-de-l-interface.md),
  [note 0002](docs/decisions/0002-grandes-lignes-du-design-system.md)
- **Déploiement par la CI** — **Workload Identity Federation** (aucune clé de service account),
  une identité par rôle (déploiement, `plan`, `apply`) ; workflow déclenché à la main : build,
  `plan`, `apply` sur le plan relu (transmis par bucket privé, jamais en artefact), puis déploiement ·
  [0015](docs/adr/0015-deploiement-par-la-ci-wif-et-apply-approuve.md),
  [note 0005](docs/decisions/0005-deploiement-en-deux-lancements.md)
- **Politique d'erreur** — `Result` aux frontières de `domain` et `application`, exceptions
  cantonnées à `infrastructure` et `apps` ·
  [0013](docs/adr/0013-politique-d-erreur-result-aux-frontieres.md)
- **Découpage en bounded contexts** — `recognition` (reconnaissance depuis une photo),
  `bibliography` (réconciliation + enrichissement, un seul contexte pour l'instant) et `curation`
  (correspondance avec la bibliothèque, la liste de souhaits et les préférences de l'utilisateur) ·
  [0010](docs/adr/0010-decoupage-bounded-contexts.md)
- **Contexte `access`** — la connexion et les sessions forment un contexte à part, qui ne connaît ni livre, ni photo ; le
  cookie et la garde des routes restent dans `apps/api` · [0018](docs/adr/0018-contexte-access.md)
- **Livres importés** (spec 006) — demandés à la BnF par leur seul ISBN, appel toléré et sans statut ; la réponse est gardée
  par `curation`, jamais par `bibliography` · [0019](docs/adr/0019-demander-a-la-bnf-les-livres-importes.md)

## Où vit quoi

| Objet | Où | Répond à |
|---|---|---|
| **ADR** | `docs/adr/` | *Pourquoi* une décision transverse, et à quelles conditions on en changerait. Figé une fois accepté. |
| **Note de décision** | `docs/decisions/` | Un choix de niveau inférieur, sans impact architectural. |
| **Dette technique** | `docs/tech-debt/` | Un défaut connu et accepté, laissé hors d'une PR : le constat, pourquoi on a reporté, quand la reprendre. Disparaît quand elle est payée. |
| **Parking** | `docs/parking.md` | Une idée ou un hors-scope qu'une spec, un plan ou un ADR reporte sans issue ni ADR pour le porter. Ajouté dans le commit qui reporte ; en sort pour devenir une issue, puis une spec ou un ADR. |
| **Rule** | `.claude/rules/` (transverses), `shared/`, `backend/`, `frontend/` | *Quoi faire* en écrivant le code. Vivante, courte, impérative, en anglais ; renvoie à son ADR sans le recopier. |
| **Spec** | `specs/NNN-*/` | Le comportement et le scope d'une feature (Spec Kit). |
| **Constitution** | `.specify/memory/constitution.md` | Les principes, relus par `/speckit-plan` et `/speckit-implement`. |

Une règle que l'outillage peut vérifier est vérifiée par lui (lint, CI) : la rule le signale, elle
ne s'y substitue pas. Quand un ADR acte une règle d'exécution, la même PR crée ou met à jour la
rule correspondante et la ligne de l'index ci-dessous.

## Rules

Les rules sans `paths` sont chargées à chaque session ; les autres quand un fichier qu'elles ciblent
est lu. L'essentiel de chacune tient en une ligne ci-dessous, pour qu'il reste visible avant même
que le fichier ne soit chargé. Les rules sont écrites en anglais ([`language.md`](.claude/rules/language.md)) et
rangées par portée : transverses à la racine de `.claude/rules/`, puis `shared/`, `backend/` et `frontend/`.

### Transverses

| Rule | S'applique à | L'essentiel |
|---|---|---|
| [`tdd.md`](.claude/rules/tdd.md) | tout le dépôt | **TDD systématique**, IaC et correctifs compris ; `domain`/`application` sans infra, adapters contre la vraie techno ou sur réponses enregistrées |
| [`tests.md`](.claude/rules/tests.md) | specs | `*.spec.ts`, imports `vitest` explicites, `toStrictEqual` ; un `it` = un scénario lisible ; **jamais `vi.mock`**, doubles qui parlent le langage du port ; test vu rouge d'abord |
| [`typescript.md`](.claude/rules/typescript.md) | `*.ts`, `*.tsx` | Strict, **ni `as`, ni `!`, ni `any`, ni `enum`** (`satisfies`, type guard, `as const`) ; unions discriminées, `switch` exhaustif ; `async` sans `await` voulu ; `kebab-case` ; anglais dans le code |
| [`module-boundaries.md`](.claude/rules/module-boundaries.md) | `apps/`, `libs/`, `tools/` | `domain` → rien, `application` → `domain` ; un contexte n'importe jamais un autre ; trois tags Nx sur chaque projet |
| [`comments.md`](.claude/rules/comments.md) | code, `infra/`, CI | Un commentaire dit ce que le code ne montre pas ; ni paraphrase ni historique ; `TODO` lié à une issue ou à la dette ; suppression de lint avec sa raison, jamais `@ts-ignore` |
| [`naming.md`](.claude/rules/naming.md) | `apps/`, `libs/`, `tools/` | Un nom dit l'intention au point d'appel, dans les mots du domaine ; un mot par notion ; ni `Manager` ni `Utils` ; un booléen qui aiguille devient une union ou deux fonctions |
| [`dates.md`](.claude/rules/dates.md) | `apps/`, `libs/`, `tools/` | Un instant ou un jour de Paris, jamais confondus ; jour calculé en un seul endroit par couche ; **`domain`/`application` ne lisent jamais l'horloge** |
| [`tech-debt.md`](.claude/rules/tech-debt.md) | tout le dépôt | Rembourser dans le changement si c'est dans le périmètre, sans ADR, sans attente extérieure et prouvable par un test ou un contrôle ; sinon consigner dans `docs/tech-debt/` dans le même changement ; une limite écrite ailleurs est une fiche |
| [`language.md`](.claude/rules/language.md) | tout le dépôt | **Une langue par surface** : code et `.claude/**` en anglais ; doc, specs, corps de PR en français ; une citation française reste en français |
| [`commits-and-pull-requests.md`](.claude/rules/commits-and-pull-requests.md) | tout le dépôt | Commits et **titre de PR en anglais**, corps de PR en français ; chaque case cochée nomme sa preuve, « non vérifié : X » écrit ; **revue demandée par le label `claude`** et traitée avant la fusion, sauf prose seule |
| [`adr.md`](.claude/rules/adr.md) | `docs/adr/`, rules, specs, `CLAUDE.md` | ADR si transverse **et** coûteux à défaire ; 4 sections, débat et critères dans l'issue ; **accepté au merge**, jamais réécrit ; une décision par ADR ; ADR et rule dans la même PR ; index unique : « Décisions actées » |
| [`delegation.md`](.claude/rules/delegation.md) | tout le dépôt | Recherche, vérifications, audits i18n, config, index de doc et infra **délégués aux sous-agents Haiku** (`.claude/agents/`) ; conception, code et décisions gardés par le modèle principal |
| [`always-work-in-a-worktree.md`](.claude/rules/always-work-in-a-worktree.md) | tout le dépôt | Un worktree `wt` par tâche, jamais sur `main` |
| [`toolchain.md`](.claude/rules/toolchain.md) | configs, `docker/`, CI | Versions dans `mise.toml` seul, à l'exact ; Renovate propose, on fusionne à la main, Nx par `nx migrate` ; Vite/Vitest, SWC pour l'API ; oxlint type-aware, ESLint pour les frontières ; suppression : directive de l'outil qui porte la règle, raison sur la ligne |
| [`infra.md`](.claude/rules/infra.md) | `infra/`, `deploy.yml` | Un module par ressource, câblés par l'env seul ; tests `plan` hermétiques d'abord ; secrets vides ; jamais d'`apply` sans `plan` relu ; CI : WIF, plan par bucket, jamais en artefact |
| [`github-actions.md`](.claude/rules/github-actions.md) | `.github/` | Actions **épinglées par SHA** (garde dans `ci.yml`), tenues à jour par Renovate ; `permissions:` minimales ; valeur d'événement par `env:`, jamais `${{ }}` dans `run:` ; une garde par étape, `set -euo pipefail`, jamais `\|\| true` pour passer ; `!cancelled()` |

### Partagées — [`shared/`](.claude/rules/shared/)

| Rule | S'applique à | L'essentiel |
|---|---|---|
| [`fix-twins.md`](.claude/rules/shared/fix-twins.md) | tout le dépôt, doc comprise | Un renommage ou un correctif atteint ses jumeaux (double et adapter, contrat dupliqué, config, doc) ou la PR dit pourquoi |

### Back — [`backend/`](.claude/rules/backend/)

| Rule | S'applique à | L'essentiel |
|---|---|---|
| [`error-policy.md`](.claude/rules/backend/error-policy.md) | tout le dépôt | `domain`/`application` ne jettent jamais : échec attendu → `Err` de `Result`, erreur à discriminant `kind`, traduction HTTP par `switch` exhaustif dans `apps/api` |
| [`domain-modeling.md`](.claude/rules/backend/domain-modeling.md) | `libs/*/{domain,application}` | Value object à constructeur privé et `of()` → `Result` ; port = interface + jeton chaîne ; use case `execute()` qui rend des DTO |
| [`adapters.md`](.claude/rules/backend/adapters.md) | `libs/*/infrastructure`, `apps/api` | Réponse externe validée par `zod`, tout ou rien ; transport injecté ; fixtures à provenance ; migrations générées ; config validée au démarrage |
| [`bibliography.md`](.claude/rules/backend/bibliography.md) | `libs/bibliography` | La **BnF seule tranche** (appel critique, échec → non vérifié) ; compléments tolérés, après le verdict, champs vides seulement ; cascade dans `application`, verdict dans `domain` ; score de réconciliation jamais fusionné avec la confiance du VLM ; résultat de chaque appel à la BnF stocké, rien de Google Books |
| [`controllers.md`](.claude/rules/backend/controllers.md) | `apps/api` | Route fermée par défaut (spec 005) ; contrôleur mince : forme HTTP prouvée au bord, sens prouvé par le domaine ; toute taille choisie par la requête a un maximum ; réponse reconstruite champ par champ ; listes en `{ items, nextCursor }` |
| [`sensitive-data.md`](.claude/rules/backend/sensitive-data.md) | `apps/api`, `infrastructure`, `application` | Des ids dans les logs, jamais de valeurs ; tout nouveau secret entre dans `SENSITIVE_KEYS` avec sa variable ; la session est un secret, l'adresse d'un compte une donnée personnelle ; jamais de secret dans une URL, un message d'erreur, une fixture |
| [`performance.md`](.claude/rules/backend/performance.md) | `apps/api`, `application`, `infrastructure` | Un ensemble lu en une requête indexée ; pagination keyset bornée ; appels externes à concurrence bornée et avec délai ; rien n'est redemandé à un fournisseur |
| [`transactions.md`](.claude/rules/backend/transactions.md) | `domain`, `application`, `infrastructure` | Transaction courte, dans une méthode d'adapter, invisible d'`application` ; course qui coûte fermée en base ; **aucun appel réseau dans une transaction** |
| [`storage.md`](.claude/rules/backend/storage.md) | contextes, `apps/api`, `tools/` | Le bucket derrière un port qui ne construit pas les clés ; objet écrit une fois ; envoi borné avant tampon ; purge par clés nommées ; identité ambiante, tests sur l'émulateur |
| [`api-tests.md`](.claude/rules/backend/api-tests.md) | `apps/api`, contextes | Chaque comportement à la couche la plus basse qui le montre ; specs HTTP en vrai HTTP ; une spec HTTP rouge par scénario d'abord ; un refus prouve que rien n'a été écrit |

### Front — [`frontend/`](.claude/rules/frontend/)

| Rule | S'applique à | L'essentiel |
|---|---|---|
| [`i18n.md`](.claude/rules/frontend/i18n.md) | `apps/web`, `libs/shared/{i18n,ui}` | Aucun texte en dur : catalogue i18next fr + en, clés typées, table explicite pour un type d'échec ; **typographie française** (espace insécable avant « : ; ! ? », `’`, `…`) vérifiée par `catalogProblems` |
| [`design-system.md`](.claude/rules/frontend/design-system.md) | `apps/web`, `libs/shared/ui` | Composants dans `libs/shared/ui`, Radix là seul ; classes Tailwind sur les tokens ; `min-h-*` pour ce qui peut grandir ; cible de 44 px ; la couleur jamais seule |
| [`impeccable.md`](.claude/rules/frontend/impeccable.md) | `apps/web`, `libs/shared/ui`, `specs/` | Écran nouveau ou changé : `/impeccable shape` avant le plan (brief dans la spec), `/impeccable audit` avant la PR ; pas de `shape` d'écran neuf sans `apps/web/PRODUCT.md` ; les rules du dépôt l'emportent sur le skill |
| [`semantic-html.md`](.claude/rules/frontend/semantic-html.md) | `apps/web`, `libs/shared/ui` | Le shell porte `<main>` et l'unique `<h1>` ; un lien navigue, un bouton agit ; liste sans puces = `role="list"` |
| [`composition.md`](.claude/rules/frontend/composition.md) | `apps/web`, `libs/shared/ui` | Composition plutôt que configuration : peu de props, enfants et slots, parties en exports plats |
| [`loading-states.md`](.claude/rules/frontend/loading-states.md) | `apps/web`, `libs/shared/ui` | État d'écran en union ; attente dans un `<output>`, jamais `role="alert"` ; toute attente a une sortie : contenu, erreur avec issue, vide avec étape suivante |
| [`slices.md`](.claude/rules/frontend/slices.md) | `apps/web` | `features/<slice>/{api,model,ui,i18n}` ; imports vers le bas, jamais d'une slice à l'autre ; routes déclarées par le shell ; modèle mince |
| [`web-ports.md`](.claude/rules/frontend/web-ports.md) | `apps/web` | Seul `api/` appelle `fetch`, injecté ; l'écran reçoit sa fonction d'API en prop ; réponse prouvée par garde, tout ou rien ; échecs en types, distingués par `code` |
| [`web-tests.md`](.claude/rules/frontend/web-tests.md) | specs du front | Requêtes par rôle et nom accessible, en français ; jamais de test id ; doubles passés en props ; specs découpées par comportement |

## Commandes

```bash
mise install                       # pose Node, Yarn, Terraform, tflint, checkov (versions : mise.toml)
yarn install                       # installe le workspace
yarn check                         # lint + format + typecheck + test + build + translations, tous projets
yarn lint                          # oxlint puis nx run-many -t lint (ESLint : frontières)
yarn test                          # nx run-many -t test
yarn build                         # nx run-many -t build
yarn typecheck                     # nx run-many -t typecheck
yarn nx translations web           # i18next-cli status + lint : traduction absente, texte en dur
yarn format                        # oxfmt          (yarn format:check pour vérifier sans écrire)

yarn api                           # démarre l'API   (http://localhost:3000/api/health)
yarn web                           # démarre le front (http://localhost:4200)
yarn bench                         # départage les adapters VLM (appels live, hors CI) — voir tools/bench/README.md
yarn db:generate                   # génère les migrations Drizzle des trois contextes (recognition, bibliography, access) depuis leur schéma
docker compose up --build          # API + front + Postgres + émulateur de bucket

yarn nx run-many -t lint -p api    # cibler un projet
yarn nx affected -t lint test build
yarn nx sync                       # resynchronise les références TypeScript après un déplacement
yarn nx graph                      # visualise le graphe de dépendances
```

Avant de démarrer l'API : `cp .env.example .env`. Une variable requise manquante fait échouer le
démarrage avec la liste de ce qui manque — c'est voulu, ne pas la contourner. `yarn api` a besoin
du Postgres et de l'émulateur de bucket de la stack (`docker compose up db bucket`) : l'API applique
les migrations au démarrage, et les specs des adapters de `recognition-infrastructure` et de
`tools/db-backup` tournent contre ces deux mêmes services (la CI les démarre aussi) ; celles de
`bibliography-infrastructure`, d'`access-infrastructure` et de `shared-sql-migrations` n'ont besoin que du Postgres. Celles de
`tools/db-backup` appellent aussi `pg_dump`, `pg_restore` et `psql` du `PATH`, en **version 18 ou
plus** (la majeure de la prod) : sans eux, `yarn check` échoue sur ce projet.

L'API **plafonne** ce qui coûte (spec 002) : au plus `DAILY_SCAN_LIMIT` analyses par jour (50 par
défaut, jour de Paris, comptées par propriétaire), `DAILY_UPLOAD_LIMIT` envois par jour (100 par
défaut, vérifiés **avant** d'écrire dans le bucket : un envoi refusé ne laisse rien), et par source
300 requêtes par minute, 10 pour celles qui écrivent (`@nestjs/throttler`, en mémoire par
instance). Les deux plafonds du jour se posent aussi dans `infra/envs/prod` (`daily_scan_limit`,
`daily_upload_limit`), avec les mêmes valeurs par défaut et la même validation : ils se maintiennent
à la main.

Les **logs** de l'API sont structurés (`apps/api/src/logging/`, **pino** via `nestjs-pino`) : une ligne
JSON par log, avec `severity` et `message` que Cloud Logging lit, la trace de `X-Cloud-Trace-Context`
sous `logging.googleapis.com/trace`, et une ligne par requête (méthode, chemin, statut, durée — jamais
ni en-têtes, ni query string, ni corps). Les clés de provider, `authorization`, `cookie`, la session, les comptes
autorisés et les octets d'image sont **retirés** à toute profondeur, par un parcours récursif (`redactSensitive`) — pas par
le `redact` de pino, qui énumère un chemin par profondeur et s'arrête toujours quelque part. `LOG_FORMAT=pretty`, le défaut en
développement, passe par `pino-pretty` (en `devDependencies`, absent de l'image : `docker-compose.yml` pose `json`). Dans `apps/api`, logger avec le `Logger` de Nest, jamais `console.*` :
c'est `useLogger` qui le route vers pino. `domain` et `application` ne connaissent aucun logger ; le
`console.error` de `ScanStoredShelfPhotoUseCase` reste hors pino, faute d'un port de journalisation.

La **frontière HTTP** de l'API (`apps/api/src/http/`) est durcie une fois pour toutes les routes :
préfixe `/api`, `Cache-Control: private, no-store` sur toute réponse (les images : `private, no-cache` et un
`ETag`), aucun CORS (le front est à la même adresse) et un **filtre d'exception global** qui uniformise
le corps des erreurs (`statusCode`, `message`, `timestamp`, `path`), respecte le statut des
`HttpException` et répond un `500` générique — sans stack — à tout le reste, journalisé en
`severity: ERROR`. Il ne traduit aucune erreur de domaine : c'est le rôle de chaque contexte
([error-policy](.claude/rules/backend/error-policy.md)).

La **connexion** (`apps/api/src/access/`, spec 005) passe par Google (`SIGN_IN_PROVIDER=google`, le client et
`ALLOWED_ACCOUNTS` requis en production) ou, en développement, par une connexion factice qui entre sous
`dev@example.test`. L'appareil est ensuite reconnu par le cookie `__session`. `WEB_ORIGIN` est l'adresse de
l'application : Google y ramène le navigateur, et une requête qui connecte ou déconnecte doit en venir.
**Le contenu reste ouvert tant que les gardes ne sont posées que sur les routes d'accès** (spec 005, phase 9). Créer
le client, remplir les secrets, ajouter ou retirer un compte : [`infra/README.md`](infra/README.md#connexion-google).

La **CI** (`.github/workflows/ci.yml`) tourne sur chaque PR et push `main`, et vérifie les mêmes
cibles que `yarn check` sur les seuls projets touchés — détail dans
[`toolchain.md`](.claude/rules/toolchain.md).

**Une seule adresse** pour le front et l'API : le front appelle `/api` en chemin relatif, relayé par Firebase
Hosting en production, par Vite en développement (`API_PROXY_TARGET`, `http://localhost:3000` par défaut).

Le **déploiement** (`.github/workflows/deploy.yml`) se lance à la main depuis `main` :
`gh workflow run deploy.yml`. Il s'arrête si Terraform a des changements, et se relance avec le nom du
plan relu — mode d'emploi, retour arrière et mise en service dans
[`infra/README.md`](infra/README.md#déploiement-par-la-ci).

## Architecture

```
apps/api/                        # NestJS : composition root, orchestration inter-contextes
apps/web/                        # React : feature-slice ; le shell (`src/app/`) route par fragment d'URL (`#/historique`)
libs/recognition/domain/         # entités, value objects, ports — zéro dépendance technique
libs/recognition/application/    # use cases, parlent aux ports
libs/recognition/infrastructure/ # adapters (Gemini, Qwen, stub) derrière ShelfScannerPort
libs/bibliography/domain/        # appariement, verdict, regroupement par œuvre, ports du catalogue — zéro dépendance technique
libs/bibliography/application/   # cascade de requêtes et use cases de la réconciliation
libs/bibliography/infrastructure/ # adapters du catalogue (BnF SRU, stub, offline) et dépôt Drizzle des réconciliations
libs/access/domain/              # comptes autorisés, connexion en cours, session, ports — ne connaît ni livre, ni photo
libs/access/application/         # reconnaître un appareil, commencer et terminer une connexion, déconnecter
libs/access/infrastructure/      # Google (OpenID Connect), connexion factice, empreintes, dépôts Drizzle des sessions
libs/shared/result/              # contenu partagé, une lib par sujet nommé
libs/shared/sql-migrations/      # applique les migrations d'un contexte sous un verrou consultatif — sans connaître aucune table
libs/shared/text-match/          # normalisation + comparaison floue de chaînes (bench, réconciliation)
libs/shared/i18n/                # façade i18next du front (useMessages, createI18n) — seule à importer i18next
libs/shared/ui/                  # design system du front : composants shadcn/ui, Tailwind, tokens — seule autorisée à importer Radix
tools/bench/                     # départage manuel des adapters VLM sur photos réelles (#10) — hors CI
tools/db-backup/                 # pg_dump hebdomadaire vers le bucket (Cloud Run Job, #22) — voir son README
tools/site-publisher/            # publie le front sur Firebase Hosting (ADR 0016) — voir son README
docker/                          # Dockerfile des apps et du job de sauvegarde — contexte de build : la racine
docs/adr/                        # décisions d'architecture : le pourquoi
docs/decisions/                  # notes de décision de niveau inférieur (pas des ADR)
docs/parking.md                  # idées et hors-scope en attente, sans issue ni ADR pour les porter
docs/tech-debt/                  # dette connue et acceptée, une fiche par sujet
infra/                           # infrastructure GCP en Terraform — voir infra/README.md
.claude/rules/                   # règles d'écriture du code : le quoi (voir « Rules » plus haut)
.specify/                        # Spec Kit : constitution, templates, scripts, hooks (voir plus bas)
specs/                           # une spec par feature, gardée durablement (Spec Kit)
```

`recognition`, `bibliography` et `access` sont fondés en code ; `curation` arrive avec sa première
implémentation. Les contextes se croisent uniquement dans l'orchestrateur d'`apps/api`
(`src/orchestration/`), via des DTO de frontière. Les règles de dépendance, appliquées par les
tags Nx et `@nx/enforce-module-boundaries`, sont dans [`module-boundaries.md`](.claude/rules/module-boundaries.md).

## Spec-driven development (GitHub Spec Kit)

Toute feature non triviale se spécifie avant de se coder, avec [GitHub Spec
Kit](https://github.com/github/spec-kit) : `specs/NNN-nom-feature/spec.md` est la source de vérité
du comportement et du scope de la feature, gardée durablement dans le repo. Toute évolution
ultérieure de cette feature **repasse par la spec avant le code**, jamais l'inverse. Une spec qui
bute sur une décision transverse propose un ADR, elle ne tranche pas à sa place. L'issue GitHub
reste le point d'entrée de discussion et de suivi ; elle référence la spec sans la dupliquer.

```
/speckit-constitution   # établit/amende les principes projet (.specify/memory/constitution.md)
/speckit-specify        # crée ou met à jour spec.md à partir d'une description en langage naturel
/speckit-clarify        # (optionnel) désambiguïse spec.md avant /speckit-plan
/speckit-plan           # produit plan.md, respecte la constitution et les ADR
/speckit-tasks          # découpe plan.md en tasks.md, ordonnées par dépendance
/speckit-analyze        # (optionnel) vérifie la cohérence spec/plan/tasks avant d'implémenter
/speckit-implement      # exécute tasks.md, puis lance /simplify (hook after_implement de .specify/extensions.yml)
/speckit-taskstoissues  # (optionnel) convertit tasks.md en issues GitHub
```

Une feature qui touche un écran de `apps/web` passe aussi par le skill **impeccable** : `/impeccable
shape` entre la spec et le plan, `/impeccable audit` avant la PR. Le plugin est déclaré, épinglé,
dans `.claude/settings.json`. Le contexte produit
et visuel du skill vit dans `apps/web/PRODUCT.md` et `apps/web/DESIGN.md` ; la note 0002 reste
l'autorité sur les tokens · [note 0004](docs/decisions/0004-impeccable-dans-le-flux-de-conception.md).

Mode d'emploi détaillé — ordre d'enchaînement, entrée/sortie de chaque commande, comment reprendre
une feature déjà spécifiée — dans [`docs/spec-driven-development.md`](docs/spec-driven-development.md).

La constitution reflète les principes de ce fichier et des rules — TDD, architecture hexagonale et
bounded contexts étanches, pas de `as`, outillage unique, français en doc/anglais en code. Elle se
met à jour avec `/speckit-constitution`, jamais en divergeant à la main.

## Workflow Git

**Toujours travailler dans un worktree dédié** (worktrunk `wt`) — voir
[`always-work-in-a-worktree.md`](.claude/rules/always-work-in-a-worktree.md), config dans
[`.config/wt.toml`](.config/wt.toml). Commits et PR :
[`commits-and-pull-requests.md`](.claude/rules/commits-and-pull-requests.md).

```bash
wt switch --create feat/ma-feature   # branche + worktree isolé (pre-start fait yarn install)
wt api                               # API sur un port dérivé de la branche · wt web pour le front
gh pr create
gh pr merge --squash --delete-branch
wt remove                            # nettoie le worktree ; supprime la branche si mergée
```

**Revue** : aucune ne vient d'elle-même. Dès que la CI est verte, poser le label `claude` sur toute PR
qui ne change pas que de la prose ; la [routine `pr-review`](routines/pr-review/README.md) la relit, et
la fusion attend que la revue soit traitée. Un critère de revue s'écrit dans une rule ·
[note 0003](docs/decisions/0003-revue-automatique-coderabbit.md).

Une décision transverse **et** coûteuse à défaire passe par un ADR avant ou avec le code — seuil et
procédure dans [`docs/adr/README.md`](docs/adr/README.md).
