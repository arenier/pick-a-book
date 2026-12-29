# infra — Terraform

Provisioning de l'infrastructure GCP (`ADR 0004`, `ADR 0009`). Hors du monorepo Nx : `infra/` a ses
propres outils et sa propre CI (job `terraform` dans `.github/workflows/ci.yml`), pas
`yarn check`.

## Prérequis

| Outil | Installation |
|---|---|
| [Terraform](https://developer.hashicorp.com/terraform/install) | `mise install`, à la racine du dépôt |
| [tflint](https://github.com/terraform-linters/tflint) | idem |
| [checkov](https://www.checkov.io/) | idem |
| [gcloud CLI](https://cloud.google.com/sdk/docs/install) | à part ; sert à l'authentification |

Les trois sont épinglés dans le [`mise.toml`](../mise.toml) de la racine, avec Node et Yarn
([ADR 0001](../docs/adr/0001-stack-et-monorepo-nx.md), amendement du 2026-09-28), et la CI les
installe à partir du même fichier (`jdx/mise-action`) : ce qui tourne en local est, par
construction, ce que la CI exécute. `infra/*/versions.tf` exige `>= 1.9` ; l'épinglage exact évite
tout écart entre un `terraform plan` local et celui de la CI. Aucune distro ne fournit Terraform par
défaut (licence BUSL, plus dans `homebrew-core`) : mise s'en charge.

```bash
brew install mise
echo 'eval "$(mise activate zsh)"' >> ~/.zshrc && exec zsh

mise install   # à la racine : Node, Yarn, Terraform, tflint, checkov
```

Mettre à jour une version, c'est modifier une ligne de `mise.toml`. Seules les versions de Node et
de Yarn ont d'autres copies (`package.json`, `docker/*.Dockerfile`), que le garde-fou de CI
« toolchain pins agree » compare à `mise.toml`.

## Authentification

Le provider `google` (`infra/envs/prod/providers.tf`) ne porte pas d'attribut `credentials` : en
l'absence de `GOOGLE_CREDENTIALS`, il retombe sur les **Application Default Credentials** du poste.
En local, personnelles — pas de clé de service account à gérer :

```bash
gcloud auth application-default login
gcloud config set project pick-a-book-505922
```

Le compte utilisateur doit porter les rôles nécessaires aux ressources provisionnées par
`infra/modules/*` — à ajuster selon le principe de moindre privilège, pas détaillé ici.

Le provider `neon` (`infra/envs/prod/providers.tf`) ne porte pas d'attribut `api_key` : il lit
`NEON_API_KEY` dans l'environnement (clé générée depuis Neon Console → Account Settings →
API Keys) :

```bash
export NEON_API_KEY=…
```

Le provider `google-beta`, qui crée le site Firebase, refuse un compte personnel qui ne dit pas à quel projet compter ses
requêtes. Depuis un poste, avant un `plan` ou un `apply` d'`envs/prod` (la CI n'en a pas besoin) :

```bash
export USER_PROJECT_OVERRIDE=true GOOGLE_BILLING_PROJECT=pick-a-book-505922
```

## Le state

Le bucket `pick-a-book-tfstate` (backend `gcs`, préfixe `prod`) a été créé **à la main, hors
Terraform**, avant que cette configuration existe — il ne peut pas se gérer lui-même. Il est privé ;
son versioning se pose à la main (« Déploiement par la CI », mise en service). `terraform init` s'y connecte automatiquement via `infra/envs/prod/versions.tf`, sans
configuration supplémentaire côté local.

## Workflow courant

```bash
cd infra/envs/prod
terraform init
terraform plan
```

Pas de `-var-file` : les variables non secrètes vivent dans `prod.auto.tfvars`, que Terraform
charge **automatiquement** (tout fichier `*.auto.tfvars` ou `terraform.tfvars`). Lancer `plan`/`apply`
sans ce fichier chargé ferait retomber Terraform sur des **prompts interactifs** pour `project_id`,
`region`, `neon_org_id` et `web_site_id` — le nom `*.auto.tfvars` supprime ce piège. Le secret, lui, ne passe pas
par là : `NEON_API_KEY` est lu dans l'environnement par le provider `neon` (voir *Authentification*),
donc il **faut** l'avoir exporté, sans quoi `plan`/`apply` échoue sur `authorization key must be
provided` — tous les providers se chargent, même pour un `apply` qui ne toucherait que du GCP.

Même chose pour l'adresse de l'alerte de sauvegarde : c'est une donnée personnelle dans un dépôt
public, elle n'est donc pas dans `prod.auto.tfvars`. Sans `TF_VAR_alert_email`, Terraform la demande
en prompt interactif.

```bash
export TF_VAR_alert_email=…
```

**Pas de sandbox GCP** (décision figée de l'issue #12) : `plan` est le seul filet avant un `apply`
qui touche directement la prod. Toujours relire un `plan` avant d'`apply`er :

```bash
terraform apply
```

`prod.auto.tfvars` est commité (non secret : `project_id`, `region`, `neon_org_id`, `web_site_id`).

## Vérifications

`fmt`, `validate`, `tflint`, la **gate de couverture**,
`terraform test` (hermétique, `mock_provider`, sans credentials ni coût) et `checkov` — les
commandes exactes sont dans le job `terraform` de
[`.github/workflows/ci.yml`](../.github/workflows/ci.yml), à rejouer en local à l'identique plutôt
que dupliquées ici.

Chaque module **et chaque env** a ses tests dans `tests/*.tftest.hcl` (TDD systématique,
`CLAUDE.md`) : assertions `plan` sur entrées → sorties, sans jamais toucher à un vrai projet GCP.
Les tests de module prouvent le comportement d'une ressource ; ceux d'`envs/prod` prouvent le
**câblage** entre modules — noms dérivés des variables, contrat de secrets dont dépend l'API,
identité propre à chaque service — que par construction aucun test de module ne peut voir.

La **gate de couverture** fait échouer la CI sur tout dossier de `modules/*` ou `envs/*` sans test.
Elle existe parce que `terraform test` sort en **0** sur un dossier qui n'a aucun fichier de test :
une suite au vert ne prouve donc pas à elle seule que quelque chose a été testé, et un nouveau
module sans test passerait inaperçu. Elle compte les blocs `run`, pas les fichiers — un
`.tftest.hcl` vide passe tout aussi silencieusement.

## Organisation

```
infra/modules/           un module par ressource : project, bucket, static-site,
                          secret-manager, service-account, artifact-registry,
                          cloud-run-service, cloud-run-job, job-freshness-alert, neon,
                          github-oidc, ci-identity, firebase-project, firebase-site
infra/modules/*/tests/   *.tftest.hcl — mock_provider, hermétique
infra/envs/prod/         seul environnement à ce jour ; assemble les modules
infra/envs/prod-identities/  les identités de la CI et l'ajout de Firebase, appliqués à la main seulement
infra/envs/*/tests/      *.tftest.hcl — tests de câblage entre modules
```

Le module `neon` provisionne l'instance Postgres (région `aws-eu-central-1`, la plus proche
d'`europe-west1` — Neon tourne sur des régions AWS/Azure, pas GCP) et expose sa connexion poolée en
sortie. `envs/prod` la câble directement dans `secret_manager` via `secret_values` : c'est la seule
exception au principe « secrets créés vides » (issue #12, décisions, point 4) — `DATABASE_URL` est
une sortie de ressource gérée, pas une valeur saisie à la main, et peut donc transiter par le state.
Tous les autres restent vides, posés hors-bande avec `gcloud secrets versions add`.

**Firebase** (ADR [0016](../docs/adr/0016-front-et-api-a-la-meme-adresse.md)) est partagé entre les deux racines :
`envs/prod-identities` l'ajoute au projet, à la main, parce que **c'est définitif** ; `envs/prod` crée le site, qui donne son
adresse à l'application. Le déploiement y publie le front ([plus bas](#front-appsweb--firebase-hosting)).

En s'ajoutant, Firebase crée deux comptes de service. `gcp-sa-firebase`, géré par Google, garde son rôle.
`firebase-adminsdk` recevait le droit d'agir au nom de tout compte de service du projet : `envs/prod-identities` lui retire ses
deux rôles, car l'application ne se sert pas du SDK d'administration de Firebase. Pour s'en servir un jour, commencer par
revenir sur ce retrait dans `modules/firebase-project`.

Seule une config racine (`infra/envs/*/main.tf`) câble les modules entre eux — un module ne
dépend jamais directement d'un autre.

## Déploiement par la CI

Le chemin normal vers la production : le workflow **Deploy**
([`deploy.yml`](../.github/workflows/deploy.yml)), lancé à la main depuis `main`. Il publie l'API, le
job de sauvegarde et le front **du même commit**. Le pourquoi est dans
l'[ADR 0015](../docs/adr/0015-deploiement-par-la-ci-wif-et-apply-approuve.md) et la
[note 0005](../docs/decisions/0005-deploiement-en-deux-lancements.md). Les `yarn deploy:*` décrits plus
bas restent en secours.

### Déployer

```bash
gh workflow run deploy.yml                              # 1. planifie ; déploie si le plan est vide
gcloud storage cat gs://pick-a-book-tfstate/plans/<nom>/plan.txt   # 2. sinon, lire le plan
gh workflow run deploy.yml -f apply_plan=<nom>          # 3. applique ce plan, puis déploie
```

Le résumé du premier run donne `<nom>` (`<id du run>-<tentative>-<commit>`). Un plan expire au bout de 7 jours,
et Terraform refuse celui dont l'état a changé depuis : relancer alors l'étape 1.

### Revenir en arrière

- **API, tout de suite** : renvoyer le trafic vers une révision précédente. Le déploiement suivant
  reprend le trafic de lui-même.

  ```bash
  gcloud run revisions list --service=pick-a-book-api --region=europe-west1
  gcloud run services update-traffic pick-a-book-api --region=europe-west1 --to-revisions=<révision>=100
  ```

- **API, job et front** : redéployer un commit plus ancien de `main`, dont l'image existe déjà.
  L'infrastructure, elle, reste celle de `main`. Si Terraform a des changements, le nom du plan porte
  ce commit : le second lancement le déploie bien. **Un commit d'avant l'adresse unique (ADR 0016) est refusé** : son
  API ne répond pas sous `/api`, que l'adresse de l'application relaie seul. Pour la même raison, ne pas renvoyer le trafic
  vers une révision aussi ancienne.

  ```bash
  gh workflow run deploy.yml -f sha=<commit>
  ```

- **Front seul** : dans la console Firebase, « Hosting », l'historique des versions permet de republier la
  précédente.

Aucun ne défait une migration de la base : voir « Restaurer ».

### Quand le plan détruit ou remplace une ressource

Le run échoue et ne garde pas le fichier de plan. Lire `plan.txt`, puis agir depuis un poste : un
`terraform state mv` si la ressource n'a fait que changer d'adresse, sinon `terraform plan` et
`terraform apply` après relecture. Il en va de même de ce que l'identité d'`apply` n'a pas le droit de
faire : modifier ou supprimer un compte de service, faire tourner un service sous un nouveau compte.

### Mise en service (une fois)

Les identités de la CI vivent dans une racine à part, [`envs/prod-identities`](envs/prod-identities) :
appliquée par la CI, elle lui permettrait de réécrire ses propres droits. **Elle s'applique toujours à la
main**, après `envs/prod`, dont elle nomme les ressources. Une exception : elle ajoute aussi Firebase au projet, dont
`envs/prod` a besoin pour créer le site. Sur un projet neuf, commencer par là, et accepter que ce soit définitif :
`terraform apply -target=module.firebase_project` dans `envs/prod-identities`, puis `envs/prod`, puis `envs/prod-identities`
en entier.

```bash
# 1. Bucket d'état : versioning, et expiration des plans (7 jours) et des anciennes versions (30 jours)
gcloud storage buckets update gs://pick-a-book-tfstate --versioning --lifecycle-file=infra/state-bucket-lifecycle.json

# 2. Identités — relire le plan avant l'apply
cd infra/envs/prod-identities && terraform init && terraform plan && terraform apply

# 3. Variables du dépôt (non secrètes)
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "$(terraform output -raw workload_identity_provider)"
gh variable set GCP_PROJECT_ID --body pick-a-book-505922
gh variable set GCP_REGION --body europe-west1
terraform -chdir=../prod init
gh variable set PROD_API_URL --body "$(terraform -chdir=../prod output -raw api_url)"

# 4. Environnements GitHub, ouverts à main seule
for environment in prod-plan prod-apply prod-deploy; do
  gh api --method PUT "repos/{owner}/{repo}/environments/$environment" --input - <<< '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
  gh api --method POST "repos/{owner}/{repo}/environments/$environment/deployment-branch-policies" -f name=main
done

# 5. Secrets (gh demande la valeur, elle ne passe pas par la ligne de commande)
gh secret set NEON_API_KEY --env prod-plan
gh secret set NEON_API_KEY --env prod-apply
gh secret set ALERT_EMAIL --env prod-plan
```

## Front `apps/web` — Firebase Hosting

`module.firebase_site` (sortie `site_origin`) est l'adresse de l'application : elle sert le front et relaie `/api/**` au service
Cloud Run ([ADR 0016](../docs/adr/0016-front-et-api-a-la-meme-adresse.md)). HTTPS et CDN compris, sans coût fixe. Terraform ne
décrit que le site. Ses fichiers, son relais et ses en-têtes forment une **version**, que publie
[`tools/site-publisher`](../tools/site-publisher/README.md), d'un bloc : une publication qui échoue laisse la précédente en
ligne.

En secours, depuis un poste, avec les droits de l'opérateur :

```bash
yarn deploy:web                                            # construit le front et le publie
terraform -chdir=infra/envs/prod output -raw site_origin   # l'adresse à ouvrir
```

**L'API d'abord** (`yarn deploy:api`) : le front ne doit jamais précéder l'API pour laquelle il est écrit.

L'ancienne adresse, un bucket public (`module.static_site`), ne garde qu'une page qui mène à la nouvelle. Le workflow
l'écrit ; `deploy:web` n'y touche pas.

## Connexion Google

L'API ne connaît que les comptes de la liste, et parle à Google sous l'identité d'un **client** créé à la main
([ADR 0017](../docs/adr/0017-connexion-google-et-session-par-cookie.md)). **À faire avant le premier déploiement qui en a
besoin** : Cloud Run refuse une révision qui cite un secret sans valeur.

1. Dans la console Google Cloud du projet, « Google Auth Platform », renseigner l'application (nom, adresse de contact),
   audience **« Externe »**, puis la passer **« En production »**. En « Test », c'est Google qui refuserait les autres comptes,
   avec son propre écran.
2. Y créer un client de type « Application Web », avec une seule adresse de redirection :
   `<site_origin>/api/sign-in/callback`, où `site_origin` est la sortie Terraform du même nom. Aucune origine JavaScript. Si la
   console demande un domaine autorisé, c'est celui de `site_origin`.
3. Donner leur valeur aux trois secrets. `read -rs` ne l'affiche pas et ne la laisse pas dans l'historique du terminal :

   ```bash
   for SECRET in GOOGLE_OAUTH_CLIENT_ID GOOGLE_OAUTH_CLIENT_SECRET ALLOWED_ACCOUNTS; do
     printf '%s : ' "$SECRET" && read -rs VALUE && echo &&
       printf %s "$VALUE" | gcloud secrets versions add "$SECRET" --project=pick-a-book-505922 --data-file=-
     unset VALUE
   done
   ```

   `ALLOWED_ACCOUNTS` : les adresses, séparées par des virgules, **écrites comme Google les connaît** (les points d'une adresse
   Gmail comptent ici). Gmail ou Google Workspace seulement.

### Ajouter ou retirer un compte

Ajouter une version de `ALLOWED_ACCOUNTS` avec la liste **entière**, puis relancer un déploiement
(`gh workflow run deploy.yml`) : la liste est lue quand une instance démarre, et la nouvelle révision la lit tout de suite.

**Une liste refusée coupe toute l'application.** Le déploiement échoue, et l'ancienne révision tombe à son tour dès qu'elle se
réveille, car elle lit la même valeur. Corriger aussitôt : ajouter une version juste, puis relancer. Le message de démarrage
donne le rang de l'adresse qui ne va pas, sans la recopier ; elles se séparent par des **virgules**.

Un compte retiré perd l'accès dès que la nouvelle révision sert. **Avant de le remettre un jour, déconnecter tous les
appareils** : l'un d'eux, resté éteint pendant le retrait, garde une session qui rouvrirait. Tant que l'écran « Accès » n'existe
pas (spec 005, troisième PR), le faire depuis la console du navigateur, sur l'application, avec un appareil reconnu :

```js
await fetch('/api/sessions', { method: 'DELETE' }); // 204
```

## Déploiement de l'API — Cloud Build

`yarn deploy:api` construit l'image `apps/api` **côté serveur avec Cloud Build** (pas de démon
Docker local requis) via [`cloudbuild.yaml`](../cloudbuild.yaml) — le Dockerfile étant à un chemin
non standard (`docker/api.Dockerfile`), `gcloud builds submit --tag` ne peut pas le cibler, d'où ce
fichier de config. Puis `gcloud run deploy` remplace l'image du service ; le module `cloud-run-service`
fait `ignore_changes` sur l'image, donc un futur `terraform apply` ne réécrase pas le déploiement. Le script
finit par renvoyer le trafic vers la nouvelle révision : après un retour arrière, il reste sinon sur l'ancienne.

```bash
yarn deploy:api
terraform -chdir=infra/envs/prod output -raw api_url   # URL du service
```

Comme `deploy:web`, le script lit projet/région/repo depuis `terraform output`, rien n'est codé en
dur.

**L'`apply` d'abord, l'image ensuite**, avec `deploy:api` comme avec `deploy:api:local` : ces scripts
ne remplacent que l'image, et seul Terraform pose les variables d'environnement. Une image qui exige
une variable pas encore appliquée (`SHELF_SCANNER_PROVIDER` ou `BIBLIOGRAPHIC_CATALOG_PROVIDER` en
production, par exemple) ne démarre pas ; le journal de la révision nomme la variable. **Avant cet
`apply`, remplir `GEMINI_API_KEY`** dans Secret Manager : la production lit les étagères avec Gemini,
service payant, et l'API refuse de démarrer sans la clé du scanner choisi.
Elle ne vérifie que sa présence : après le déploiement, analyser une vraie photo prouve que la clé est
valide.

### Créer ou remplacer la clé Gemini

**La clé se crée dans le projet de l'application, `pick-a-book-505922`**, où Terraform active l'API Gemini. Une clé
créée dans un autre projet, comme ceux qu'AI Studio ouvre de lui-même (`gen-lang-client-…`), cesse de marcher le jour où
ce projet est supprimé, sans que rien ici ne le signale : les envois passent encore, mais chaque analyse finit en `502`
et l'API écrit « API key not valid » dans ses logs.

**Une clé valide ne suffit pas : il faut aussi des crédits.** Gemini se paie d'avance, et les crédits appartiennent au
compte de facturation du projet, « Pick a Book », pas au projet ni à la clé. À zéro, chaque analyse finit aussi en `502`,
avec « Gemini answered 402 » dans les logs. Ils s'achètent dans la page de facturation d'AI Studio et expirent au bout
d'un an.

1. Dans AI Studio, importer le projet `pick-a-book-505922`, puis y créer la clé. La limiter à l'API Gemini
   (« Generative Language API » dans la console Google Cloud, « Identifiants ») : sans cela, elle ouvrirait aussi les
   autres API du projet qui acceptent une clé.
2. Lui donner sa valeur, lue au clavier pour ne pas la laisser dans l'historique du shell :

   ```bash
   read -rs GEMINI_KEY && printf %s "$GEMINI_KEY" |
     gcloud secrets versions add GEMINI_API_KEY --project pick-a-book-505922 --data-file=- ; unset GEMINI_KEY
   ```

3. Relancer le déploiement (`gh workflow run deploy.yml`) : une instance ne lit la clé qu'à son démarrage, et celle qui
   tourne garde l'ancienne.
4. Analyser une photo. Ensuite seulement, désactiver l'ancienne version du secret et supprimer l'ancienne clé.

### Activer Google Books (facultatif)

Sans clé, l'API n'appelle jamais Google Books et les fiches viennent de la BnF seule (spec 004). Cloud Run
refuse une révision qui cite un secret vide : la clé se pose donc **avant** d'être attachée à l'API.

1. Déployer une fois : Terraform active l'API Google Books et crée le secret `GOOGLE_BOOKS_API_KEY`, vide.
2. Créer la clé dans la console Google Cloud, restreinte à l'API « Books », et y lire le quota par jour.
3. Lui donner sa valeur, lue au clavier pour ne pas la laisser dans l'historique du shell :

   ```bash
   read -rs GOOGLE_BOOKS_KEY && printf %s "$GOOGLE_BOOKS_KEY" |
     gcloud secrets versions add GOOGLE_BOOKS_API_KEY --data-file=- ; unset GOOGLE_BOOKS_KEY
   ```

4. Mettre `google_books_key_has_value = true` dans `infra/envs/prod/prod.auto.tfvars`, par une PR, puis
   déployer.
5. Ouvrir la fiche d'un livre sans résumé de la BnF. Si l'appel échoue, l'API dit pourquoi dans ses
   logs (« No complement for book… ») : `quota` pour un quota épuisé, `refused` pour une clé fausse, restreinte à une
   autre API ou à d'autres adresses, une API non activée, ou un appel que Google refuse depuis Cloud Run.
   Sans bloc ni ligne de log, Google a répondu, mais sans volume qui corresponde.

Prérequis Cloud Build, une seule fois sur un projet neuf :

```bash
gcloud services enable cloudbuild.googleapis.com   # pas encore dans les APIs du module project

# Les projets GCP récents ne créent plus le service account Cloud Build « legacy » : les builds
# tournent sous le SA Compute par défaut, qui doit porter le rôle builder, sinon `gcloud builds
# submit` échoue en PERMISSION_DENIED même pour un owner.
PROJECT_NUMBER=$(gcloud projects describe pick-a-book-505922 --format='value(projectNumber)')
gcloud projects add-iam-policy-binding pick-a-book-505922 \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/cloudbuild.builds.builder"
```

`cloudbuild.yaml` porte `logging: CLOUD_LOGGING_ONLY` pour cette raison : sous le SA Compute, le
build ne peut pas écrire dans le bucket de logs par défaut, il envoie ses logs à Cloud Logging.

### Alternative sans Cloud Build — `yarn deploy:api:local`

Build de l'image **en local** (Docker Desktop lancé), push vers Artifact Registry, puis
`gcloud run deploy`. Aucune permission Cloud Build en jeu — utile si le SA build n'est pas encore
en place, ou pour builder hors ligne. Même dérivation `terraform output`, rien codé en dur.

## Sauvegarde de la base — `pg_dump` hebdomadaire (ADR 0006, issue #22)

Le job `pick-a-book-db-backup` (Cloud Run Job, code dans [`tools/db-backup`](../tools/db-backup))
tourne **chaque lundi à 3 h 17, heure de Paris**. Il fait un `pg_dump --format=custom` de la base
Neon par sa connexion directe (`DATABASE_URL_DIRECT`), **prouve** le fichier (`pg_restore --list`
lisible, au moins une table avec des données), l'envoie dans `${project_id}-backups` sous
`postgres/AAAAMMJJTHHMMSSZ.dump`, **puis seulement** élague pour ne garder que les 8 derniers.
Une exécution qui échoue ne touche à rien. Un snapshot élagué reste récupérable 30 jours grâce au
versioning du bucket.

Deux alertes Cloud Monitoring envoient un email à `TF_VAR_alert_email` : `pick-a-book-db-backup —
no successful run in 8d` si aucune exécution n'a réussi depuis 8 jours, et `pick-a-book-db-backup —
a run failed` dès qu'une exécution échoue. Deux politiques et non une seule à deux conditions :
Cloud Monitoring refuse une politique PromQL qui porte plus d'une condition.

### Mise en service (une fois)

```bash
export NEON_API_KEY=… TF_VAR_alert_email=…
cd infra/envs/prod && terraform plan && terraform apply && cd -
yarn deploy:db-backup
gcloud run jobs execute pick-a-book-db-backup --region=europe-west1 --wait
gcloud storage ls "gs://$(terraform -chdir=infra/envs/prod output -raw backups_bucket_name)/postgres/"
```

- Ce que le `plan` doit montrer : les APIs Cloud Scheduler et Monitoring ; le secret
  `DATABASE_URL_DIRECT` et sa version ; le compte `pick-a-book-db-backup` avec ses deux droits (ce
  secret, `objectUser` sur le bucket de sauvegardes) ; le job, son droit `run.invoker`, son
  planning ; le canal email et les deux politiques d'alerte ; le **retrait** du droit de l'API sur le
  bucket de sauvegardes.
- Lancer la première exécution **juste après** l'`apply` : tant qu'aucune exécution n'a réussi, la
  condition « aucune réussite depuis 8 jours » est vraie, et l'alerte part.
- Si l'`apply` échoue sur `iam.serviceAccounts.actAs`, le compte qui applique Terraform doit porter
  `roles/iam.serviceAccountUser` sur `pick-a-book-db-backup` : créer un job ou un planning qui
  s'exécute sous une identité, c'est agir en son nom.

### Vérifier que l'alerte arrive

Une exécution volontairement cassée doit produire un email dans les minutes qui suivent. La
surcharge ne vaut que pour cette exécution :

```bash
gcloud run jobs execute pick-a-book-db-backup --region=europe-west1 --wait \
  --update-env-vars=BACKUP_GENERATIONS=0
```

### Restaurer

On ne restaure **jamais directement sur la base de prod** : d'abord dans une base vide, qu'on
vérifie, puis on bascule `DATABASE_URL` si c'est un vrai sinistre. `--no-owner --no-privileges` :
les rôles de Neon ne sont pas ceux de la base cible. Il faut `pg_restore` 18 ou plus (`brew install
libpq`, ou l'image `postgres:18`).

```bash
BUCKET=$(terraform -chdir=infra/envs/prod output -raw backups_bucket_name)
gcloud storage ls "gs://${BUCKET}/postgres/"                       # le plus récent est le dernier
gcloud storage cp "gs://${BUCKET}/postgres/<snapshot>.dump" ./restore.dump

# Essai de restauration, dans le Postgres local (docker compose up db)
psql postgresql://pick_a_book:pick_a_book@localhost:5433/pick_a_book -c 'CREATE DATABASE restore_check'
pg_restore --no-owner --no-privileges --exit-on-error \
  --dbname=postgresql://pick_a_book:pick_a_book@localhost:5433/restore_check ./restore.dump
psql postgresql://pick_a_book:pick_a_book@localhost:5433/restore_check \
  -c 'SELECT status, count(*) FROM shelf_scans GROUP BY status'
```

En cas de sinistre réel, même commande vers une base Neon **vide** : une branche Neon neuve, ou un
nouveau projet recréé par `terraform apply`, puis `DATABASE_URL` mis à jour. La table des migrations
Drizzle fait partie du dump : au démarrage, l'API trouve le schéma à jour et ne rejoue rien.

**Après une restauration, tout le monde se reconnecte.** La sauvegarde garde les tables des sessions, mais pas leurs lignes :
elles rouvriraient des appareils déconnectés depuis. Une restauration faite **chez Neon** (branche, retour dans le temps) les
ramène, elle. Les vider avant d'y brancher l'API :

```sql
TRUNCATE access_sessions, access_sign_in_attempts;
```

L'aller-retour dump → restauration est couvert par les specs de `tools/db-backup`. **La procédure
ci-dessus doit quand même avoir été jouée une fois sur un vrai snapshot de prod** (critère
d'acceptation de #22) : c'est ce qui prouve qu'elle fonctionne contre Neon.

## Bucket des photos de référence (bench reconnaissance, issue #10)

`module.bucket_reference_photos` (sortie `reference_photos_bucket_name`) héberge les photos
d'étagère réelles servant au bench des adapters VLM — l'alternative bucket au dossier local
gitignoré `fixtures/reference-photos/` prévue par l'issue #10. Bucket privé, sans service account
dédié : accès via les ADC de l'opérateur, comme pour `terraform apply` (voir Authentification
ci-dessus).

```bash
gcloud storage cp mes-photos/*.jpg gs://$(terraform -chdir=infra/envs/prod output -raw reference_photos_bucket_name)/
gcloud storage ls gs://$(terraform -chdir=infra/envs/prod output -raw reference_photos_bucket_name)/
```

La vérité terrain (YAML) reste commitée dans le dépôt à côté du protocole de bench — seules les
photos elles-mêmes (poids, contexte ressourcerie) passent par ce bucket ou par le dossier local,
jamais par un commit.
