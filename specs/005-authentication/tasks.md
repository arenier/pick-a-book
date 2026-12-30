---

description: "Task list for the authentication"
---

# Tasks: Authentification

**Input**: Design documents from `/specs/005-authentication/`
**Prerequisites**: plan.md, spec.md, design-brief.md, research.md, data-model.md, contracts/access-api.md, quickstart.md

**Tests**: obligatoires (constitution, principe I). **Une tâche = un cycle rouge/vert/refactor** : la spec nommée d'abord, vue
rouge, puis le code minimal.

**Organization**: par user story, découpées en **quatre PR** déployables séparément :

| PR | Phases | Contenu |
|---|---|---|
| **1. La nouvelle adresse** | 1 à 3 | Hosting, préfixe `/api`, cache privé, publication, analyses longues |
| ↳ d'abord, à part | 1 | Firebase, le site et les secrets : ce qui est déjà en place chez Google rejoint `main` sans attendre |
| **2. La connexion côté API** | 4 à 6 | Contexte `access`, connexion (US1), déconnexion (US3) |
| **3. Les écrans** | 7 et 8 | Connexion, attente, photo gardée (US1), écran « Accès » (US3) |
| **4. La fermeture** | 9 | Tout refuser sans connexion (US2) |
| Après la mise en production | 10 | Vérifications et finitions |

US2 est livrée en dernier, bien que P1 : la fermer avant les écrans couperait l'application à son propre utilisateur.
**L'application n'est pas protégée avant la PR 4.**

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance non terminée)
- **[Story]** : US1 (ouvrir sur mon téléphone), US2 (garder les autres dehors), US3 (reprendre la main)
- **Auteur** : un geste que seul l'auteur fait, ou qui attend son accord (production, console Google)

## Rappels valables pour toutes les tâches

- Pas de `as`, assertions strictes, jamais `vi.mock` ; `domain` et `application` ne jettent pas et ne lisent jamais l'horloge.
- Chemins courts : `DOM` = `libs/access/domain/src/lib`, `APP` = `libs/access/application/src`,
  `INF` = `libs/access/infrastructure/src/lib`, `API` = `apps/api/src`, `WEB` = `apps/web/src`.
- Un port modifié entraîne ses doubles et tous ses adapters dans la même tâche (`fix-twins.md`).
- Aucune adresse de compte, aucun identifiant de session dans le dépôt, un message d'erreur ou un log. Les tests n'utilisent
  que des adresses en `@example.test`, ou en `@gmail.com` manifestement inventées quand la règle des comptes l'exige.
- Textes d'écran dans les deux langues au même commit.

---

## Phase 1: Setup — Firebase et ses droits (PR 1)

- [X] T001 Relever, en lecture seule, ce qu'héberge le projet Google (services, tâches, buckets), et le faire confirmer par
      l'auteur. S'il ne sert que pick-a-book, corriger le commentaire de `infra/modules/project/main.tf`, le message de son
      `tests/project.tftest.hcl` et la description de `project_roles` dans `infra/modules/ci-identity/variables.tf`. Sinon,
      **s'arrêter** : la décision de l'ADR 0016 est à revoir avec l'auteur
- [X] T002 Dans `infra/envs/prod-identities/` (`main.tf`, `versions.tf`, `providers.tf`, `.terraform.lock.hcl`), assertions
      d'abord dans `tests/prod-identities.tftest.hcl` : provider `google-beta` avec `user_project_override` ; API
      `firebase.googleapis.com` et `firebasehosting.googleapis.com` activées ; module `infra/modules/firebase-project/`, protégé par
      `prevent_destroy`, avec un commentaire disant qu'il est définitif
- [X] T003 Même racine, assertions d'abord : `roles/firebasehosting.admin` pour `apply` et `deploy`, `roles/firebasehosting.viewer`
      pour `plan`, et aucun droit sur Firebase lui-même pour la CI (research § 12)
- [X] T004 **Auteur** : relire le plan de `prod-identities`, puis l'appliquer. **L'ajout de Firebase est définitif.** Vérifier
      aussitôt que le nom `pick-a-book` est libre (`sites.create` avec `validateOnly`, qui ne crée rien) ; s'il est pris, en
      choisir un autre avant T005
- [X] T005 [P] Module `infra/modules/firebase-site/` (`main.tf`, `variables.tf`, `outputs.tf`, `versions.tf`, `README` dans
      l'en-tête), `tests/firebase-site.tftest.hcl` d'abord : `google_firebase_hosting_site`, `prevent_destroy`, adresse en
      sortie
- [X] T006 Dans `infra/envs/prod/` (assertions d'abord dans `tests/prod.tftest.hcl`) : le module de T005, son nom dans
      `prod.auto.tfvars` ; les secrets `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` et `ALLOWED_ACCOUNTS`, **créés vides** et
      lisibles par le compte de l'API, mais pas encore attachés. `WEB_ORIGIN` ne bouge pas (research § 13)
- [X] T007 **Sans attendre la suite** : retirer du compte `firebase-adminsdk` ses deux rôles sur le projet, dont
      `serviceAccountTokenCreator`, par `google_project_iam_member_remove` dans `infra/envs/prod-identities/main.tf`, assertions
      d'abord. Laisser l'autre compte, géré par Google. L'écrire dans `infra/README.md`. **Auteur** pour l'application

---

## Phase 2: Foundational — Une seule adresse (PR 1, bloquant)

**But** : le front et l'API répondent à la même adresse, et aucune réponse ne reste en cache à tort. Rien ne change à l'écran.

### API

- [X] T008 Préfixe `/api` dans `API/http/http-boundary.ts` (+ spec), santé comprise. Suivent dans la même tâche : les helpers de
      `API/{http,recognition,orchestration}/testing/` et leurs specs HTTP, `API/main.ts`, la santé de `docker-compose.yml`
- [X] T009 `Cache-Control: private, no-store` posé **avant le routage** dans `API/http/http-boundary.ts` (+ spec). **Rouge** : une
      réponse 200, un 404 de route inconnue, un 429 et un 500 le portent. Retirer le `@Header('Cache-Control', 'no-store')` de
      `API/orchestration/shelf-photo-book.controller.ts`, devenu inutile, et ajuster `shelf-photo-book.complement.http.spec.ts`
- [X] T010 Remplacer `API/http/immutable-private-cache.interceptor.ts` par `revalidated-image.interceptor.ts` : `private, no-cache`,
      `ETag` tiré de l'identifiant et de la sorte d'image. **Rouge**, dans `API/recognition/shelf-photos.cache.http.spec.ts` :
      200 avec l'`ETag` ; `If-None-Match` égal → 304 **sans lecture du bucket** ; égal mais affaibli (`W/`) → 304 ; autre
      image → 200 ; 404 et 502 sans `ETag`

### Front

- [X] T011 [P] Relayer `/api` vers `API_PROXY_TARGET` (défaut `http://localhost:3000`) dans `apps/web/vite.config.mts`, en `server` et
      en `preview`, spec d'abord dans `WEB/dev-proxy.spec.ts`. Suivent : `docker-compose.yml` (`http://api:3000`) et
      `.config/wt.toml` (`wt web` vise le port de `wt api`)
- [X] T012 Chemin relatif `/api` dans les trois slices : `WEB/features/photo-upload/api/scan-shelf-photo.ts`,
      `WEB/features/upload-history/api/http.ts` et `WEB/features/reconciliation/api/http.ts` (+ specs). Retirer
      `VITE_API_BASE_URL` de `WEB/vite-env.d.ts`, `package.json` et `.github/workflows/deploy.yml`
- [X] T013 [P] `WEB/app/public-address.ts` (+ spec) et son appel dans `WEB/main.tsx` : ouverte sur `*.firebaseapp.com`, la page mène
      à la même adresse sur `web.app`, chemin, requête et fragment compris ; ailleurs, rien

### Publication

- [X] T014 Créer l'outil `tools/site-publisher/` sur le modèle de `tools/db-backup/` (`package.json` et ses trois tags,
      `tsconfig*.json`, `eslint.config.mjs`, `vitest.config.mts`, `README.md`) ; son manifeste dans les trois
      `docker/*.Dockerfile` ; `yarn nx sync`. **Aucune dépendance d'exécution** : `dist/` doit tourner seul
- [X] T015 `tools/site-publisher/src/lib/site-configuration.ts` (+ spec) : relais de `/api/**` vers le service Cloud Run ;
      `/assets/**` en `public, max-age=31536000, immutable` ; la page en `no-cache` ; `frame-ancestors 'none'` et `nosniff`
      partout
- [X] T016 `tools/site-publisher/src/lib/publish-site.ts` (+ spec, contre un faux serveur HTTP local) : créer la version, déclarer
      les fichiers (SHA-256 du contenu compressé), envoyer **ceux que Google réclame**, finaliser, publier. **Rouge** : un
      fichier déjà connu n'est pas renvoyé ; un échec à une étape ne publie rien et nomme l'étape ; le jeton n'apparaît dans
      aucun message ; délai sur chaque requête
- [X] T017 [P] `tools/site-publisher/src/lib/moved-page.ts` (+ spec) : la page de l'ancien bucket. Elle mène à la nouvelle adresse
      **en gardant le fragment** (un favori `#/historique/<id>` arrive au bon envoi), avec un lien visible sans JavaScript
- [X] T018 `tools/site-publisher/src/main.ts` : lit le site, le dossier et le jeton dans l'environnement, échoue avec la liste de ce
      qui manque
- [X] T019 `.github/workflows/deploy.yml` : l'outil construit dans le job `front`, **sans identité**, et transmis en artefact ; le job
      `web` publie sur Hosting, vérifie la page, ses fichiers et `/api/health` **par la nouvelle adresse**, puis remplace le
      contenu de l'ancien bucket par la page de T017. **Le site est préparé avant de remplacer l'API**, et mis en ligne après (research § 13). Santé de l'API sous `/api`. L'étape `Resolve the commits` refuse un
      commit sans `tools/site-publisher`, qui n'aurait pas `/api`. Adresse du déploiement GitHub à jour
- [X] T020 [P] Jumeaux : `infra/README.md` (mise en service, retour arrière, secours local), `package.json` (`deploy:web`),
      `README.md`, `.env.example`, les paragraphes de `CLAUDE.md` sur l'hébergement du front, les commandes `curl` des
      `quickstart.md` des specs 001 à 004

---

## Phase 3: Foundational — Une analyse plus longue que l'adresse ne le permet (PR 1)

**But** : FR-018. Une réponse coupée à 60 secondes n'est pas annoncée comme une panne, et ne relance rien.

- [X] T021 `hasRunningAttempt(id, lease)` dans le port `libs/recognition/domain/src/lib/scan/shelf-scan-repository.port.ts`, son
      double `libs/recognition/application/src/testing/in-memory-shelf-scan-repository.ts` et l'adapter Drizzle, qui réutilise
      la requête de `start-attempt.ts`. **Rouge**, contre Postgres : analyse ouverte → vrai ; fermée → faux ; ouverte depuis
      plus que son bail (5 minutes) → faux
- [X] T022 `analysing` dans `GetShelfScanUseCase` et `ShelfScanDetailDto` (+ specs), le bail injecté par
      `API/recognition/recognition.module.ts` ; demandé seulement si l'analyse n'a pas abouti, puis l'envoi est relu : elle a pu
      finir entre les deux. Contrat prouvé dans
      `API/recognition/shelf-photos.detail.http.spec.ts` ; mettre à jour
      `specs/002-upload-history/contracts/shelf-photos-history-api.md`
- [X] T023 [P] Attente de l'envoi, dans `WEB/features/photo-upload/api/lost-scan.ts` (+ spec, attente injectée) et
      `scan-shelf-photo.ts`. Une réponse est **perdue** si c'est un 5xx dont le corps n'a pas le `statusCode` de l'API. **Rouge** :
      502 et 504 de Hosting → lecture du détail toutes les 3 s ; `completed` → les livres ; `failed` sans `analysing` →
      `upstream` ; toujours en cours à 120 s du départ → `overdue` ; 502 de l'API → `upstream`, sans attente ; **jamais un
      second `POST`**
- [X] T024 [P] Même règle pour la relance, dans `WEB/features/upload-history/api/lost-rescan.ts` (+ spec), `history-api.ts` et le
      garde de `model/entry-detail.ts`. **Rouge** en plus : un envoi `failed` avec `analysing` n'est pas un échec. Une phrase
      dit pourquoi les deux slices ont chacune leur copie

**Checkpoint, PR 1** : `yarn check`, `infra-checker` et `docs-index-auditor` verts ; relecture à froid ; déploiement, puis les
lignes « PR 1 » de quickstart § 4.

- [X] T025 Une fois la PR 1 déployée : vérifier que Hosting relaie `Origin`, sans code de plus. Le CORS est encore là :
      une requête à travers `web.app` avec l'ancienne origine reçoit `Access-Control-Allow-Origin` **si et seulement si**
      l'en-tête est passé. Vérifier aussi le 304 d'une image. Noter les deux résultats dans
      `specs/005-authentication/research.md` ; si `Origin` ne passe pas, réviser le contrat avant T044

---

## Phase 4: Foundational — Le contexte `access` (PR 2, bloquant pour US1 et US3)

**But** : les règles et les tables. Aucune route.

- [X] T026 Créer `libs/access/{domain,application,infrastructure}` sur le modèle de `libs/bibliography` (manifestes avec les tags
      `context:access`, `README.md`, configs) ; la règle de frontière dans `eslint.config.mjs` ; les manifestes dans les trois
      `docker/*.Dockerfile` ; `yarn nx sync` ; `.claude/rules/module-boundaries.md`. Voir `yarn lint` refuser un import de
      `access` depuis `libs/recognition/domain`
- [X] T027 [P] `DOM/account-email.ts` et `DOM/allowed-accounts.ts` (+ specs) : « non vide, une seule arobase, 254 caractères au
      plus », espaces retirés, minuscules ; liste « jamais vide ». **L'erreur ne contient jamais l'adresse**
- [X] T028 [P] `DOM/return-address.ts` (+ spec) : « commence par `#/`, 200 caractères au plus, sinon `#/` ». **Rouge** :
      `//ailleurs.example`, `https://…`, `#//ailleurs`, un retour à la ligne, une valeur absente
- [X] T029 [P] `DOM/session.ts` (+ spec) : « expirée après 180 jours sans usage ; à renouveler après 24 heures », bornes exactes
      comprises, l'heure reçue en argument
- [X] T030 [P] `DOM/sign-in-attempt.ts` (+ spec) : « expirée après 10 minutes »
- [X] T031 Ports et erreurs de data-model.md dans `DOM/` (+ `ports.spec.ts`, `errors.spec.ts`) : `SessionRepositoryPort`,
      `SignInAttemptRepositoryPort`, `IdentityProviderPort`, `SecretsPort` ; `DeviceNotRecognised`, `SignInExpired`,
      `AccountNotAllowed`, `IdentityProviderUnavailable`, `IdentityNotProven`. Doubles en mémoire dans `APP/testing/`, avec la
      même atomicité
- [X] T032 [P] `INF/node-secrets.adapter.ts` (+ spec) : 32 octets au hasard en base64url ; SHA-256 ; empreinte du compte par HMAC,
      l'identifiant de session pour clé. **Rouge** : le même compte sous deux sessions donne deux empreintes
- [X] T033 Tables `access_sessions` et `access_sign_in_attempts` de data-model.md dans `INF/drizzle/schema.ts`, `drizzle.config.ts`,
      `yarn db:generate` étendu, migration générée, journal `__drizzle_migrations_access` ; `API/database/database.module.ts`
      (+ spec) et la copie des migrations dans `apps/api/vite.config.mts`
- [X] T034 `INF/drizzle-session-repository.adapter.ts` (+ spec contre Postgres). **Rouge** : `touch` sur une session supprimée ne la
      recrée pas ; `deleteAll` ; `deleteExpired` ; aucune colonne ne contient l'identifiant ni l'adresse
- [X] T035 `INF/drizzle-sign-in-attempt-repository.adapter.ts` (+ spec contre Postgres) : `consume(id, state)` en un seul
      `DELETE … RETURNING`. **Rouge** : deux retours simultanés → un seul gagne ; `state` d'une autre connexion → rien n'est
      supprimé
- [X] T036 [P] Exclure les données des deux tables de la sauvegarde dans `tools/db-backup/src/lib/pg-dump.ts` (+ spec, vrai
      `pg_dump`) : les tables sont dans l'archive, vides. `infra/README.md`, « Restaurer » : tout le monde se reconnecte, et
      vider les sessions après une restauration faite chez Neon

**Checkpoint** : `yarn nx run-many -t lint typecheck test -p access-domain access-application access-infrastructure` vert.

---

## Phase 5: User Story 1 - Ouvrir l'application sur mon téléphone, côté API (Priority: P1)

**Goal** : se connecter avec Google et être reconnu ensuite, sans rien montrer à l'écran.

**Independent Test** : avec la connexion factice, `POST /api/sign-in`, suivre l'adresse rendue avec le cookie, puis
`GET /api/session` → 204.

- [X] T037 [P] [US1] `APP/lib/recognise-device.use-case.ts` (+ spec). **Rouge** : session valide ; à renouveler ou non ; inconnue ou
      expirée → `DeviceNotRecognised` ; compte retiré de la liste → `DeviceNotRecognised` **et session supprimée**, donc
      toujours fermée si le compte revient
- [X] T038 [P] [US1] `APP/lib/start-sign-in.use-case.ts` (+ spec) : garde la connexion en cours, rend l'adresse de Google, efface les
      lignes expirées des deux tables
- [X] T039 [US1] `APP/lib/complete-sign-in.use-case.ts` (+ spec). **Rouge** : compte autorisé → nouvelle session, nouvel
      identifiant ; connexion consommée **avant** l'appel à Google ; renoncement → aucune session, aucune erreur ; un
      `Err` par échec de data-model.md, chacun avec l'adresse de retour quand elle est connue ; aucun ne porte le compte refusé
- [X] T040 [US1] Ajouter `openid-client` v6 à `libs/access/infrastructure/package.json`, à une version exacte, et écrire
      `INF/google/google-identity-provider.adapter.ts` (+ spec, contre un faux serveur OpenID local qui signe ses jetons).
      **Rouge**, un test par contrôle : portée `openid email`, `prompt=select_account`, PKCE ; mauvais `nonce`, mauvais
      destinataire, mauvais émetteur, jeton expiré → `IdentityNotProven` ; `email_verified` faux, ou ni `@gmail.com` ni `hd` →
      compte refusé ; réponse au-delà de **10 s**, 5xx → `IdentityProviderUnavailable` ; ni code, ni jeton, ni secret dans un
      message
- [X] T041 [P] [US1] `INF/stub/stub-identity-provider.adapter.ts` (+ spec) : renvoie aussitôt vers le retour de connexion, avec
      `dev@example.test`
- [X] T042 [US1] `API/config/sign-in.ts` (+ spec) et `environment.ts` : `SIGN_IN_PROVIDER` (`google` ou `stub`, `stub` refusé en
      production), `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `ALLOWED_ACCOUNTS` (séparés par des virgules).
      **Rouge** : production sans l'un d'eux → refus de démarrer ; une adresse invalide **n'est pas recopiée** dans le
      message. Suivent `.env.example`, `docker-compose.yml`, `SENSITIVE_KEYS` de `API/logging/redact-sensitive.ts` (+ spec), et
      `WEB_ORIGIN` dans l'alias `wt api` de `.config/wt.toml`
- [X] T043 [US1] `API/access/session-cookie.ts` (+ spec) : lire, poser, effacer `__session` : `HttpOnly`, `SameSite=Lax`, `Path=/`,
      180 jours, `Secure` si `WEB_ORIGIN` est en `https` ; valeur `s.…` ou `p.…`. **Rouge** : cookie absent, doublé, mal formé ou
      trop long → rien, **sans lecture en base**
- [X] T044 [US1] Gardes `recognise-device.guard.ts`, `origin.guard.ts`, `signed-in.guard.ts` et le décorateur
      `open-route.decorator.ts`, qui exige une raison, dans `API/access/` (+ specs) ; déclarées ensemble dans
      `API/access/access.module.ts`, posées pour l'instant **sur les seules routes d'accès**. **Rouge** : `Origin` absent ou
      autre sur ce qui modifie → 403 `WRONG_ORIGIN` ; renouvellement une fois par jour au plus
- [X] T045 [US1] `API/access/access.controller.ts` : `GET /api/session` et `POST /api/sign-in`, dans
      `API/access/access.http.spec.ts`. **Rouge**, une spec par ligne du contrat : 204, 401 `SIGN_IN_REQUIRED`, 200 et son
      cookie, 409 `ALREADY_SIGNED_IN` sans toucher à la session, `returnTo` étranger → `#/`
- [X] T046 [US1] `GET /api/sign-in/callback` et son filtre `API/access/sign-in-callback.filter.ts`, dans
      `API/access/sign-in-callback.http.spec.ts`. **Rouge**, une spec par ligne du tableau du contrat, 429 et 500 compris :
      **toujours 303**, vers `WEB_ORIGIN` seulement, avec le bon sort du cookie ; retour rejoué ; deux onglets ; rien du retour
      dans les logs capturés
- [X] T047 [US1] Dans `infra/envs/prod/main.tf`, assertions d'abord : `SIGN_IN_PROVIDER=google`, les trois secrets attachés à l'API,
      `WEB_ORIGIN` sur la nouvelle adresse. Retirer le CORS de `API/http/http-boundary.ts` (+ spec). Réécrire les paragraphes
      de `CLAUDE.md` et `infra/README.md` qui en parlent, et y écrire : créer le client Google, remplir les secrets, ajouter ou
      retirer un compte (**tout déconnecter avant d'en remettre un**)

---

## Phase 6: User Story 3 - Reprendre la main, côté API (Priority: P2)

**Goal** : fermer un appareil, ou tous.

**Independent Test** : deux cookies reconnus ; `DELETE /api/sessions` avec l'un ; `GET /api/session` → 401 pour les deux.

- [X] T048 [P] [US3] `APP/lib/sign-out.use-case.ts` (+ spec) : cette session, ou toutes, connexions en cours comprises
- [X] T049 [US3] `DELETE /api/session` et `DELETE /api/sessions` dans `API/access/access.controller.ts`, prouvés dans
      `API/access/sign-out.http.spec.ts`. **Rouge** : 204 et cookie effacé ; appareil déjà oublié → 204 pour la première, **401
      pour la seconde, et aucune session supprimée** ; `Origin` étranger → 403, rien de supprimé

**Checkpoint, PR 2** : `yarn check`, `infra-checker` et `config-sync-auditor` verts ; relecture à froid, sécurité d'abord.

- [X] T050 **Auteur**, avant de déployer la PR 2 : créer le client de connexion dans la console Google (statut « En production »,
      adresse de retour `https://<site>/api/sign-in/callback`) et donner leur valeur aux trois secrets. Une révision qui cite un
      secret vide ne démarre pas
- [X] T051 **Auteur**, une fois la PR 2 déployée : se connecter depuis la console du navigateur, dans **Safari et Chrome sur Mac**,
      fermer, rouvrir, et vérifier `GET /api/session` → 204. Noter le résultat dans `specs/005-authentication/research.md`.
      **Si le cookie ne tient pas, s'arrêter avant la PR 3** : l'ADR 0016 est à revoir

---

## Phase 7: User Story 1 - Les écrans de connexion (Priority: P1) 🎯 MVP

**Goal** : se connecter depuis le téléphone, retrouver sa page et sa photo.

**Independent Test** : quickstart § 1.

- [X] T052 [P] [US1] `WEB/features/access/model/access-state.ts` et `sign-in-notice.ts` (+ specs) : les unions de data-model.md, et la
      lecture du paramètre `signin` (`refused`, `unavailable`, `expired`, `failed` ; toute autre valeur ignorée)
- [X] T053 [P] [US1] `WEB/features/access/api/access-api.ts` (+ spec) : `readSession`, `startSignIn`, `fetch` et `timeout` injectés, 30 s ;
      échecs `offline`, `rateLimited`, `failed` ; 409 → déjà connecté ; une adresse de Google hors `https` est refusée, sauf
      en développement
- [X] T054 [P] [US1] `WEB/features/access/api/kept-photo.ts` (+ spec) : garder, reprendre, effacer dans IndexedDB, en octets avec type,
      nom et heure. **Rouge** : photo de plus d'une heure → absente, et effacée ; stockage refusé → un résultat, jamais une
      exception. `fake-indexeddb` en dépendance de développement
- [X] T055 [P] [US1] `WEB/features/access/api/device-marks.ts` (+ spec) : « quelqu'un s'est connecté ici » (`localStorage`) et « une
      photo est attendue » (`sessionStorage`). Stockage indisponible → comme un appareil neuf
- [X] T056 [US1] Textes de la slice dans `WEB/features/access/i18n/{fr,en}.json`, reliés dans `WEB/i18n/resources.ts` ; passe
      `/impeccable clarify` sur chaque phrase du tableau des états du brief
- [X] T057 [P] [US1] `WEB/features/access/ui/google-button.tsx` (+ spec), logo officiel servi par l'application, versions claire et
      sombre, 44 px. **Relire d'abord les règles de marque de Google sur la police**, et écrire la raison des couleurs hors
      tokens dans le code (research § 10)
- [X] T058 [US1] `WEB/features/access/ui/sign-in-screen.tsx` (+ spec), selon le brief. **Rouge** : une phrase par `notice`, en `Alert`
      sauf les déconnexions, en `<output>` ; renoncement → aucun message ; compte refusé → « Choisir un autre compte » ; photo
      gardée annoncée, jamais montrée ; départ vers Google → bouton inactif ; navigateur intégré reconnu → une phrase ;
      connexion factice présentée comme telle ; focus sur l'intertitre
- [X] T059 [US1] `WEB/app/watched-fetch.ts` (+ spec) : signale un 401 `SIGN_IN_REQUIRED` et lui seul, et rend la réponse telle quelle
- [X] T060 [US1] `WEB/app/use-access.ts` (+ spec) : la machine à états. **Rouge** : appareil connu → contenu aussitôt ; inconnu →
      attente puis connexion ; premier 401 → contenu démonté et marque retirée ; pas de réseau → `unreachable` ; page restaurée
      par « retour » (`pageshow`, `persisted`) → revérifie
- [X] T061 [US1] `WEB/app/bound-api.ts` (+ spec) : les fonctions d'API de `photo-upload`, `upload-history` et `reconciliation`, liées au
      `fetch` de T059 et passées en props par `WEB/app/app.tsx`. L'envoi **attend la fin de la vérification**, et la refait après
      un échec réseau
- [X] T062 [US1] Photo rendue : `initialPhoto` et `onPhotoChange` dans
      `WEB/features/photo-upload/ui/{photo-upload-screen.tsx,use-photo-upload.ts}` (+ specs). **Rouge** : au retour, l'aperçu et
      « Analyser la photo » prêt, **aucune requête partie** ; photo introuvable → la phrase prévue ; envoyée, remplacée ou
      abandonnée → oubliée
- [X] T063 [US1] Monter l'ensemble dans `WEB/app/app.tsx` et `app.sign-in.spec.tsx` : aucun contenu ni navigation sur l'écran de
      connexion ; retour à `#/historique/<id>` après connexion ; `signin` retiré de l'adresse ; pas d'écran de connexion qui
      clignote sur un appareil reconnu

**Checkpoint** : quickstart § 1 dans le navigateur, avec la connexion factice.

---

## Phase 8: User Story 3 - L'écran « Accès » (Priority: P2)

**Goal** : fermer un appareil, ou tous, depuis l'application.

**Independent Test** : quickstart § 3.

- [X] T064 [P] [US3] `signOut` et `signOutEverywhere` dans `WEB/features/access/api/access-api.ts` (+ spec). Un 401 vaut une
      déconnexion réussie **pour cet appareil seulement** : pour tous, il veut dire que rien n'a été fermé
- [X] T065 [US3] `WEB/features/access/ui/access-screen.tsx` (+ spec) et ses textes. **Rouge** : cet appareil → immédiat ; tous →
      confirmation sur place, focus sur « Annuler » ; l'autre bouton inactif pendant l'attente ; échec réseau → `Alert` qui dit
      que la déconnexion **n'est pas confirmée**, et « Réessayer »
- [X] T066 [US3] Route `#/acces` dans `WEB/app/routes.ts` (+ spec), lien discret de 44 px au bas de chaque page dans `WEB/app/app.tsx`,
      absent de l'écran de connexion ; à la déconnexion, marques et photo gardée effacées, contenu démonté
      (`app.access.spec.tsx`)

**Checkpoint, PR 3** : `yarn check` et `translations-auditor` verts ; `/impeccable audit` ; 360 px, texte à 200 %, clair et sombre ;
relecture à froid. Après déploiement, la photo gardée survit au passage chez Google dans Safari et Chrome sur Mac.

- [X] T067 **Avant de déployer la PR 3**, qui ajoute la vérification à l'ouverture, mesurer 50 lectures de l'historique et
      20 ouvertures de sa page, application réveillée : c'est la référence de SC-006, qu'on ne pourra plus prendre ensuite. Notée
      dans `specs/005-authentication/research.md` § 14

---

## Phase 9: User Story 2 - Garder les autres dehors (Priority: P1)

**Goal** : sans connexion, rien ne répond, par aucune adresse.

**Independent Test** : quickstart § 2, par `web.app` et par `run.app`.

- [ ] T068 [US2] `API/access/closed-by-default.http.spec.ts` : énumère toutes les routes de l'application démarrée et échoue si l'une
      répond sans session, hors de la liste écrite dans le test. **Voir ce test rouge d'abord** : toutes les routes de contenu
      y sont ouvertes. Il reste rouge jusqu'à T069, dans le même commit
- [ ] T069 [US2] Rendre les quatre gardes globales, déclarées dans `API/access/access.module.ts` dans l'ordre **reconnaître, limiter,
      contrôler `Origin`, refuser** ; `RateLimitGuard` quitte `API/app/app.module.ts`. Marquer ouvertes, avec leur raison, les
      seules routes du contrat. **Rouge**, `API/access/guard-order.http.spec.ts` : un inconnu refusé est compté ; un appareil
      reconnu ne partage pas son seau
- [ ] T070 [US2] Limite par session, ou commune à tous les inconnus, dans `API/http/rate-limit.guard.ts` (+
      `throttling.http.spec.ts`, `shared-budget.http.spec.ts`). **Rouge** : seau des inconnus épuisé → un appareil reconnu
      passe ; `X-Forwarded-For` inventé → même seau. Retirer `trust proxy` de `API/http/http-boundary.ts` et son commentaire
- [ ] T071 [US2] Le refus ne dit rien et ne fait rien, dans `API/access/refusals.http.spec.ts`. **Rouge** : même corps pour un envoi
      qui existe et un autre inventé (hors `path` et `timestamp`) ; envoi, analyse et relance refusés → **ni objet, ni ligne, ni
      appel payant** ; image avec le bon `If-None-Match` → 401, pas 304 ; compte non autorisé → aucune session, aucune trace
- [ ] T072 [US2] `.github/workflows/deploy.yml` : `Resolve the commits` refuse un commit sans
      `apps/api/src/access/closed-by-default.http.spec.ts`. `infra/README.md`, « Revenir en arrière » : **jamais vers une révision
      Cloud Run d'avant la fermeture**, avec le moyen de la reconnaître
- [ ] T073 [P] [US2] Jumeaux : `.claude/rules/backend/controllers.md` (la règle est en vigueur), `CLAUDE.md` (plafonds, frontière HTTP,
      contextes), `apps/web/PRODUCT.md`, `docs/parking.md`, la note de remplacement de FR-012 dans
      `specs/002-upload-history/spec.md`, et la constitution par `/speckit-constitution`

- [ ] T080 [P] [US1] Un envoi qui échoue pendant que l'utilisateur est sur un autre écran perd son message : au retour, la photo est là,
      prête à partir, sans dire pourquoi elle n'est pas partie. Garder l'échec jusqu'à ce qu'il soit vu (`WEB/app/use-sending.ts`,
      `app.sending.spec.tsx`)
- [ ] T081 [P] [US1] Un écran de connexion resté ouvert plus d'une heure annonce encore une photo gardée, qui sera perdue au retour
      (FR-022). Ne plus l'annoncer passé ce délai, ou la garder de nouveau au départ vers Google (`WEB/app/photo-in-hand.ts`)

**Checkpoint, PR 4** : `yarn check`, `config-sync-auditor` et `docs-index-auditor` verts ; relecture à froid, sécurité seulement ;
`/security-review` sur la branche.

---

## Phase 10: Polish — après la mise en production

- [ ] T074 Demander chaque route sans cookie par `web.app` **et** par `run.app` (SC-001), et consigner le résultat dans
      `specs/005-authentication/research.md`
- [ ] T075 **Auteur** : chercher la valeur exacte de son cookie et de son adresse dans les journaux et dans une sauvegarde, sans les
      écrire nulle part (SC-005) ; déconnecter tous les appareils et vérifier l'autre (SC-004)
- [ ] T076 Refaire la mesure de T067, avec une session (SC-006) : moins de 100 ms d'écart, ou une fiche dans `docs/tech-debt/`
- [ ] T077 **Auteur** : ouvrir un nouvel appareil en moins de 15 s (SC-003), et un favori de l'ancienne adresse (FR-017)
- [ ] T078 [P] Ajouter à `docs/tech-debt/verifications-hors-ci.md` ce qui reste non vérifié : Safari sur iPhone, et la session tenue un
      mois (SC-002), avec la date à laquelle regarder
- [ ] T079 [P] `/impeccable document` pour `apps/web/DESIGN.md` et son annexe ; `README.md` des libs `access` ; fermer l'issue #127

---

## Couverture des exigences

| Exigence | Tâches | Exigence | Tâches |
|---|---|---|---|
| FR-001, FR-003 | T068, T069 | FR-012 | T027, T042, T075 |
| FR-002 | T071 | FR-013 | T042 |
| FR-004, FR-006 | T040 | FR-014 | T048, T049, T065 |
| FR-005 | T029, T037, T043 | FR-015 | T037 |
| FR-007 | T028, T046, T063 | FR-016 | T009, T010, T060 |
| FR-008 | T053, T056, T058 | FR-017 | T004, T013, T017, T019 |
| FR-009, FR-022 | T054, T061, T062, T066 | FR-018 | T021 à T024 |
| FR-010 | T043, T046 | FR-020 | T069, T070 |
| FR-011 | T032, T034, T036 | FR-021 | T055, T060 |

FR-019 ne demande aucune tâche : le contenu reste rattaché à `OWNER_ID`, et `access` ne le connaît pas (T026).

## Dependencies & Execution Order

- **PR 1 → PR 2 → PR 3 → PR 4**, chacune déployée et vérifiée avant de coder la suivante : T025 et T051 peuvent tout arrêter.
- Phase 1 : T001 → T002 et T003 → T004 → T006. T005 est libre. T007 attend T004.
- Phase 2 : T008 avant T009, T010 et T012 ; T014 → T015 à T018 → T019. T020 en dernier.
- Phase 3 : T021 → T022 → T023 et T024. T012 avant T023 et T024.
- Phase 4 : T026 bloque tout ; T031 attend T027 à T030 ; T033 → T034 et T035.
- Phase 5 : T039 attend T037 et T038 ; T044 attend T037, T042 et T043 ; T045 → T046 ; T047 en dernier.
- Phase 6 attend T045. Phase 8 attend T063. T068 avant T069.

### Parallel Opportunities

- PR 1 : l'infrastructure (T002 à T006), l'API (T008 à T010, T021, T022), et l'outil de publication (T014 à T018) touchent des
  fichiers différents.
- PR 2 : T027 à T030 et T032 ; puis T037, T038 et T041.
- PR 3 : T052 à T055, et T057.

## Implementation Strategy

1. **PR 1 seule a déjà de la valeur** : une adresse courte, et des analyses longues qui ne se perdent plus.
2. **MVP visible** : la PR 3. L'application demande la connexion, mais l'API répond encore à qui l'appelle directement.
3. **Protection réelle** : la PR 4. Ni bibliothèque ni envies (specs 006 et 007) avant elle.
