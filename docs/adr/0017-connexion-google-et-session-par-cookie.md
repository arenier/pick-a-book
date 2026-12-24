# ADR 0017 — Connecter par Google, puis reconnaître l'appareil par une session de l'API

Statut : accepté · Date : 2026-12-24 · Issue : [#127](https://github.com/arenier/pick-a-book/issues/127) · Liée à l'ADR
[0016](0016-front-et-api-a-la-meme-adresse.md) (même adresse pour le front et l'API)

## Contexte

L'application est ouverte à qui connaît son adresse. La [spec 005](../../specs/005-authentication/spec.md) la ferme avant
l'arrivée de données personnelles (specs 006 et 007). Un seul utilisateur, debout, d'une main, sur un réseau médiocre :
il ne doit presque jamais se reconnecter. Un appareil perdu doit pouvoir être fermé, et le dépôt est public.

## Décision

**Google dit qui se connecte, une fois par appareil ; ensuite, l'API seule reconnaît l'appareil, par une session qu'elle
garde en base.**

- **Connexion** par OpenID Connect, menée côté API (code d'autorisation, avec PKCE), limitée à l'identité du compte. Seuls
  entrent les comptes dont l'adresse, vérifiée par Google, est dans une liste posée en configuration.
- **Session** : un identifiant tiré au hasard, dans le cookie `__session` (`HttpOnly`, `Secure`, `SameSite=Lax`). La base
  n'en garde que l'empreinte, avec celle de l'adresse du compte et la date du dernier usage. Elle expire après 180 jours
  sans usage.
- **Connexion en cours** : Hosting ne relaie qu'un cookie, `__session` porte donc aussi cet état. C'est un enregistrement
  distinct en base, valable dix minutes, à usage unique et lié au navigateur, qui garde ce que le retour de Google doit
  prouver (`state`, `nonce`, vérificateur PKCE) et l'adresse demandée. Il n'ouvre aucun accès. L'identifiant est toujours
  renouvelé à la réussite. Un appareil déjà reconnu garde sa session : on ne lui ouvre pas de connexion.
- **Vérification** à chaque requête, dans l'API : la session existe, n'a pas expiré, et l'adresse de son compte est
  toujours dans la liste.
- **Toute route est fermée par défaut.** En ouvrir une est une déclaration explicite sur la route, avec sa raison.
- Aucun jeton de Google n'est gardé, ni envoyé au front.

C'est une seule décision : Google sans session obligerait à y repasser sans cesse, une session sans connexion n'identifie
personne, et les deux ne protègent que si aucune route n'y échappe.

## Conséquences

- Fermer un appareil, ou tous, c'est supprimer des lignes : l'effet est immédiat.
- Une lecture en base de plus par requête, par clé indexée. La date du dernier usage et le cookie ne sont renouvelés
  qu'une fois par jour au plus : 180 jours glissants, à un jour près, sans une écriture par requête. La base devient
  nécessaire pour servir une photo.
- Si Google est en panne, les appareils reconnus continuent ; seules les nouvelles connexions attendent.
- **Un client OAuth est à créer à la main** dans la console de Google, par nous et par quiconque installe le projet. Son
  secret va dans Secret Manager ; la liste des comptes, donnée personnelle, n'entre jamais dans le dépôt. Google
  recommande d'identifier un compte par son `sub` plutôt que par son adresse ; la liste étant faite d'adresses, le garder
  n'apporterait rien ici.
- Le développement et les tests se connectent par un double, que la configuration de production refuse.
- `SameSite=Lax` empêche un autre site d'agir au nom de l'utilisateur, à condition qu'**aucun `GET` ne modifie le
  contenu ni ne lance un travail payant**.
- Les photos ne peuvent plus être gardées un an sans question : le navigateur redemande à l'API avant de les réafficher.
- Le contenu reste rattaché à `OWNER_ID`, pas au compte Google : un autre service de connexion s'ajoute derrière la
  même session, sans migration.
- Rules modifiées : [`controllers.md`](../../.claude/rules/backend/controllers.md) (routes fermées par défaut) et
  [`sensitive-data.md`](../../.claude/rules/backend/sensitive-data.md) (session et comptes).

### Ce qui la rouvrirait

- Un second propriétaire, avec son propre contenu → une notion de compte dans le modèle, et la question d'un service
  d'identité complet.
- La lecture de la session ajoute plus de 100 ms à une requête sur vingt, sur 7 jours, application réveillée → une
  session signée, avec une liste des sessions fermées.

## Alternatives écartées

- **Un code d'accès unique**, d'abord retenu : aucune dépendance. Mais un secret de plus à garder, qu'on peut prêter ou
  deviner, et un générateur et une limite d'essais à construire.
- **Garder le jeton de Google et le vérifier à chaque requête**, comme avec un serveur d'identité : pas de session à nous.
  Mais il expire au bout d'une heure, avec un aller-retour chez Google même au milieu d'un envoi, et ne se révoque pas
  par appareil.
- **Une session dans un jeton signé, sans base** : pas de lecture par requête. Mais un appareil perdu resterait ouvert
  jusqu'à l'expiration, sauf à tenir une liste en base, donc à perdre l'avantage.
- **IAP devant Cloud Run** : presque rien à coder. Mais ni l'écran, ni la durée, ni la déconnexion ne nous appartiennent,
  et le projet ne s'installerait plus hors de Google.
- **Un service d'identité (Keycloak, Firebase Authentication)** : fait pour plusieurs utilisateurs et services de
  connexion. Hors de proportion pour un seul compte.
