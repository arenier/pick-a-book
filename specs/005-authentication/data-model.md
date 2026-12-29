# Data model : authentification

Contexte `access`. Rien n'y connaît un livre, une photo ou le propriétaire du contenu.

## Domaine (`libs/access/domain`)

| Objet | Contenu | Règle |
|---|---|---|
| `AccountEmail` | L'adresse, sans espaces et en minuscules | Non vide, une seule arobase, 254 caractères au plus |
| `AllowedAccounts` | Une liste d'`AccountEmail` | Jamais vide |
| `ReturnAddress` | Un fragment de l'application (`#/…`) | Commence par `#/`, 200 caractères au plus, sinon `#/` |
| `Session` | Empreintes de l'identifiant et du compte, création, dernier usage | Expirée après 180 jours sans usage ; à renouveler après 24 heures |
| `SignInAttempt` | Empreinte de l'identifiant, `state`, `nonce`, vérificateur PKCE, `ReturnAddress`, création | Expirée après 10 minutes, consommée une seule fois |

Deux valeurs portent les secrets : `Secret` (32 octets au hasard, affiché `[secret]`) et `Fingerprint`, ce qu'on en garde.

### Ports

| Port | Méthodes | Échec déclaré |
|---|---|---|
| `SessionRepositoryPort` | `find`, `save`, `touch`, `delete`, `deleteAll`, `deleteExpired` | aucun : une base en panne rejette |
| `SignInAttemptRepositoryPort` | `save`, `consume(id, state)`, `deleteAll`, `deleteExpired` | aucun |
| `IdentityProviderPort` | `authorizationUrl(attempt)`, `identify(query, attempt)` → compte identifié, ou renoncement | `IdentityProviderUnavailable`, `IdentityNotProven`, et `AccountNotAllowed` pour une adresse dont Google ne répond pas |
| `SecretsPort` | `generate()`, `fingerprint(secret)`, `accountFingerprint(secret, email)` | aucun |

## Application

| Use case | Rôle | Échecs |
|---|---|---|
| `RecogniseDevice` | Identifiant → session valide, à renouveler ou non ; supprime celle d'un compte retiré | `DeviceNotRecognised` |
| `StartSignIn` | Crée la connexion en cours, rend l'adresse de Google | aucun |
| `CompleteSignIn` | Consomme la connexion, identifie le compte, ouvre la session | `SignInExpired`, `AccountNotAllowed`, `IdentityProviderUnavailable`, `IdentityNotProven` |
| `SignOut` | Ferme cette session, ou toutes | aucun |

L'heure est passée en argument par `apps/api`. `AccountNotAllowed` ne porte pas l'adresse refusée.

## Stockage (`libs/access/infrastructure`)

Deux tables, une migration, un journal à part (`__drizzle_migrations_access`).

| `access_sessions` | | |
|---|---|---|
| `id_hash` | text, clé primaire | SHA-256 de l'identifiant |
| `account_hash` | text, non nul | HMAC de l'adresse, clé : l'identifiant |
| `created_at`, `last_used_at` | timestamptz, non nuls | |

| `access_sign_in_attempts` | | |
|---|---|---|
| `id_hash` | text, clé primaire | SHA-256 de l'identifiant |
| `state`, `nonce`, `code_verifier` | text, non nuls | Sans valeur sans le cookie, effacés après usage |
| `return_to` | text, non nul | |
| `created_at` | timestamptz, non nul | |

Les données des deux tables sont exclues de la sauvegarde.

## Front

État d'accès du shell :

| État | Écran |
|---|---|
| `checking { known: true }` | Le contenu demandé, l'envoi utilisable |
| `checking { known: false }` | « Ouverture de l'application… » |
| `confirming` | Page restaurée par « retour » : l'attente ; le contenu est là, caché |
| `open` | L'application |
| `closed { notice? }` | La connexion ; `notice` : `refused`, `unavailable` (Google), `expired`, `offline`, `rateLimited`, `failed` (l'API), `signedOut`, `signedOutEverywhere`, `othersStillSignedIn` |
| `unreachable { known, failure }` | Appareil connu : l'application, chaque écran disant son échec. Sinon : la phrase de `failure` (`offline`, `rateLimited`, `failed`) et « Réessayer » |

Dans le navigateur, jamais une preuve d'accès :

| Où | Quoi | Effacé |
|---|---|---|
| `localStorage` | « Quelqu'un s'est connecté ici » | À la déconnexion et au premier refus |
| `sessionStorage` | « Une photo est attendue au retour » | Quand l'accès s'ouvre, à la déconnexion, ou si la photo est abandonnée |
| IndexedDB | La photo gardée : octets, type, nom, heure | Quand l'accès s'ouvre, déconnexion, abandon, ou périmée à l'ouverture |
