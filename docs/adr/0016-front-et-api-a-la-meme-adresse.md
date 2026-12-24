# ADR 0016 — Servir le front par Firebase Hosting, qui relaie l'API à la même adresse

Statut : accepté · Date : 2026-12-24 · Issue : [#127](https://github.com/arenier/pick-a-book/issues/127) · Remplace l'[ADR 0004](0004-hebergement-cloud-run.md) pour le
seul hébergement du front · Liée à l'ADR [0017](0017-connexion-google-et-session-par-cookie.md) (connexion)

## Contexte

Le front est servi depuis un bucket public, à `https://storage.googleapis.com/<bucket>/`, et l'API depuis une adresse
`run.app`. La [spec 005](../../specs/005-authentication/spec.md) ferme l'accès, ce que ces deux adresses gênent :

- **L'adresse du front est partagée.** Pour un navigateur, tous les buckets publics de Google forment une seule origine :
  une page étrangère hébergée là peut lire ce que la nôtre garde dans le navigateur, et passe le CORS de l'API.
- **Le front et l'API sont deux sites différents.** Un cookie de l'API y est un cookie tiers, que Safari bloque. Or les
  photos sont chargées par des balises `<img>`, qui n'envoient rien d'autre qu'un cookie.

L'adresse est aussi longue et sans nom. Le budget reste quasi nul, sans coût fixe (ADR 0004).

## Décision

**Firebase Hosting sert le front et relaie `/api/**` au service Cloud Run de l'API.** Le navigateur ne connaît qu'une
adresse, sur `web.app` : le front appelle l'API par un chemin relatif, jamais par l'adresse `run.app`.

- L'API répond sous le préfixe `/api`, en développement aussi, où Vite relaie comme le fait Hosting.
- Cloud Run reste l'hébergement de l'API, et le bucket privé celui des photos : l'ADR 0004 tient pour le reste.
- L'ancien bucket ne garde qu'une page qui mène à la nouvelle adresse.

## Conséquences

- Un cookie posé par l'API est accepté partout et accompagne les photos. Le CORS et `WEB_ORIGIN` n'ont plus de raison
  d'être en production.
- La page s'affiche sans attendre le réveil de Cloud Run (6 s mesurées), qui se fait pendant la prise de photo.
- **Une réponse de plus de 60 secondes est coupée.** L'analyse continue côté API, et l'écran doit en retrouver le résultat
  (spec 005, FR-018). Un `POST` coupé n'est pas rejoué ; un `GET` l'est, plusieurs fois : aucune lecture ne doit
  approcher ce délai.
- **Un seul cookie traverse, `__session`** : tout ce que l'API veut retrouver dans un cookie passe par celui-là.
- **Un intermédiaire de plus** : `X-Forwarded-For` porte deux adresses par Hosting, une seule en direct. Le réglage
  `trust proxy` et la limite par source (spec 002) sont à revoir.
- L'adresse `run.app` reste joignable : la protection est dans l'API, jamais dans Hosting.
- Une réponse de l'API n'est jamais marquée `public` : Hosting la garderait et la servirait à d'autres.
- L'identité de déploiement de la CI reçoit le droit de publier sur Hosting ; les principes de l'ADR
  [0015](0015-deploiement-par-la-ci-wif-et-apply-approuve.md) ne changent pas.
- **Firebase ne se retire pas d'un projet Google** une fois ajouté. Seul le site se supprime.
- Dépendance de plus à Google, pour le front seulement : ailleurs, n'importe quel serveur qui sert des fichiers et relaie
  `/api` le remplace.

Essai du 24/12/2026, dans un projet jetable : envois de 88 et 147 secondes acceptés, 25 Mo acceptés, 50 secondes de
traitement acceptées, 70 coupées ; environ 20 ms ajoutées par requête. Le
cookie `__session` a fait l'aller-retour avec `curl` ; il reste à le vérifier dans Safari et Chrome, à la livraison de la
spec 005 (SC-002).

### Ce qui la rouvrirait

- Plus d'une analyse sur cent dépasse 60 secondes → rendre l'analyse asynchrone, ce qui touche l'ADR
  [0003](0003-orchestration-sans-event-bus.md), ou faire servir le front par l'API.
- Le trafic dépasse durablement le palier gratuit de Hosting (360 Mo par jour, photos comprises) → faire servir le front
  par l'API.

## Alternatives écartées

- **Garder les deux adresses, avec un jeton dans la page** : presque rien à changer. Mais le jeton serait lisible depuis
  l'adresse partagée, Safari efface ce stockage après sept jours sans visite, et les photos seraient à télécharger par
  notre code.
- **Faire servir le front par l'API** : une seule image à déployer, aucun service de plus. Mais la page attend le réveil de
  Cloud Run, et l'adresse reste en `run.app`. C'est le repli.
- **Un domaine raccordé directement à Cloud Run** : belle adresse pour une dizaine d'euros par an. Mais ce raccordement est
  en préversion et Google le déconseille en production.
- **Un domaine derrière un répartiteur de charge** : la voie recommandée par Google, avec un coût fixe d'environ 18 dollars
  par mois que l'ADR 0004 exclut.
