# Research : authentification

Les deux grandes décisions sont dans les ADR [0016](../../docs/adr/0016-front-et-api-a-la-meme-adresse.md) (adresse) et
[0017](../../docs/adr/0017-connexion-google-et-session-par-cookie.md) (connexion et session), avec les mesures de l'essai du
24/12/2026. Ce document règle ce qu'ils laissent au plan. « À vérifier » marque ce que rien n'a encore prouvé.

## 1. Où vit le code

**Décision** : un contexte `access`, en trois libs ([ADR 0018](../../docs/adr/0018-contexte-access.md)). Dans `apps/api` : le
cookie, les gardes, les routes, le câblage. Dans `apps/web` : une slice `access`, et l'état d'accès dans le shell.

## 2. Parler à Google

**Décision** : la bibliothèque **`openid-client`** (v6), derrière un port `IdentityProviderPort`. Les adresses de Google sont
fournies en dur, sans découverte à chaque réveil. Portée demandée : `openid email`. `prompt=select_account`, pour pouvoir
changer de compte après un refus. Délai : 10 secondes par échange.

**Raison** : `state`, `nonce`, PKCE, émetteur, destinataire et expiration sont autant de contrôles dont l'oubli ne se voit
pas. Mieux vaut un code relu par d'autres. La seule liste à nous est celle des comptes, avec `email_verified` exigé.

Sa documentation décrit la configuration sans découverte, l'injection de `fetch` et le délai (30 secondes par défaut).

**Comptes acceptés** : Gmail ou Google Workspace seulement. Pour une autre adresse, Google ne fait pas autorité : la boîte peut
avoir changé de main. L'adresse doit donc finir par `@gmail.com`, ou le jeton porter `hd`.

**Écarté** : Passport et Auth.js apportent leur propre session ; `google-auth-library` laisse `state`, `nonce` et PKCE à notre
charge.

**La signature du jeton n'est pas vérifiée**, ce qu'OpenID Connect permet ici (Core, 3.1.3.7) : le jeton vient de Google
lui-même, en TLS, jamais par le navigateur. La vérifier coûterait un échange de plus à chaque connexion.

**Tests** : un faux serveur OpenID local, en vrai HTTP, qui signe ses jetons. Un test par contrôle : mauvais `nonce`, mauvais
destinataire, jeton expiré, adresse non vérifiée, réponse lente.

**Le code de Google passe par les journaux de Cloud Run**, qui gardent l'adresse entière de chaque requête (relevé le
25/12/2026) ; les nôtres n'en gardent que le chemin. Accepté : ce code ne sert qu'une fois, dans les minutes qui suivent, et
seulement avec le secret du client et le vérificateur PKCE. La session, elle, ne passe jamais par une adresse (FR-010).
[Fiche de dette](../../docs/tech-debt/code-de-google-dans-les-journaux.md).

**Statut de l'application chez Google** : « En production », pas « Test ». En test, c'est Google qui refuse les autres comptes,
avec son propre écran, et le scénario 3 de US2 ne serait plus le nôtre. La page de Google réserve l'avertissement
« application non validée » aux portées sensibles, dont `openid email` ne fait pas partie ; **à vérifier** à la création.

## 3. La connexion factice

**Décision** : `SIGN_IN_PROVIDER` vaut `google` ou `stub`. `stub` est la valeur par défaut hors production et y est refusé, comme
`SHELF_SCANNER_PROVIDER`. Il renvoie aussitôt vers le retour de connexion, avec le compte `dev@example.test`. Tout le reste
du parcours est le vrai : cookie, enregistrement en cours, session. Mettre une autre adresse dans `ALLOWED_ACCOUNTS`
montre le refus.

## 4. Ce que garde la base

- L'identifiant de session : 32 octets au hasard. La base n'en garde que le SHA-256, qui suffit pour une valeur
  impossible à deviner.
- L'adresse du compte se devine, elle : un SHA-256 seul permettrait de vérifier une hypothèse. **Son empreinte est un HMAC
  dont la clé est l'identifiant de session**, que la base n'a pas. À chaque requête, l'API la recalcule pour chaque compte
  autorisé et compare : c'est ainsi qu'un compte retiré perd l'accès. **Sa session est alors supprimée**, pas seulement
  refusée : sinon, remettre le compte rouvrirait un téléphone perdu. Un appareil resté muet pendant le retrait y échappe :
  le mode d'emploi dit de tout déconnecter avant de remettre un compte
  ([fiche de dette](../../docs/tech-debt/appareils-qui-echappent-a-un-retrait.md)).
- La connexion en cours est consommée par un `DELETE … RETURNING`, **avant** l'appel à Google : un retour rejoué ne trouve
  rien. Il cherche l'identifiant **et** le `state` ensemble : le retour d'un autre onglet, ou d'une page étrangère, ne détruit
  pas la connexion en cours. Aucun appel réseau dans une transaction.
- « Déconnecter tous les appareils » efface aussi les connexions en cours. **Une seule échappe** : celle dont Google vérifie le
  retour à cet instant, déjà consommée, pendant dix secondes au plus. Accepté : il faut un compte autorisé, qui pourrait se
  reconnecter juste après (même fiche).
- Les lignes expirées des deux tables sont effacées à chaque début de connexion. Pas de tâche planifiée.

**La sauvegarde exclut ces deux tables** (`pg_dump --exclude-table-data`) : restaurer une vieille sauvegarde rouvrirait
sinon des appareils déconnectés depuis. Après une restauration, tout le monde se reconnecte. Une restauration faite côté
Neon ne passe pas par là : le mode d'emploi dit de vider les sessions.

## 5. Le cookie

`__session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, 180 jours (dix minutes pour une connexion en cours). `Secure` dès que `WEB_ORIGIN` est en `https` ; pas en développement,
où tous les navigateurs ne l'acceptent pas sur `http://localhost`. Sa valeur commence par `s.` (session) ou `p.` (connexion en
cours) : une seule table est lue.

`SameSite=Lax` laisse passer le retour de Google, qui est une navigation. Il n'empêche pas une page étrangère de **faire
poser** un cookie : elle pourrait lancer une connexion et remplacer la session en place. **Les requêtes qui modifient exigent
donc un en-tête `Origin` égal à `WEB_ORIGIN`.** Hosting relaie bien cet en-tête : vérifié en production le 25/12/2026, à
travers `web.app`, en `GET`, `POST`, `PATCH` et `DELETE`. L'API n'y nomme l'ancienne origine que si la requête la porte.

**Le cookie tient** : vérifié en production par l'auteur le 29/12/2026 (T051), dans Safari et Chrome sur Mac. Après une vraie
connexion Google, le navigateur quitté puis rouvert, `GET /api/session` répond 204 dans les deux. L'ADR 0016 est donc confirmé
sur ce point. Reste non vérifié : la session tenue un mois (SC-002), et Safari sur iPhone.

## 6. Quatre gardes, dans cet ordre

1. **Reconnaître** l'appareil : lit le cookie et la base, renouvelle au besoin, ne refuse rien.
2. **Limiter** : par session si l'appareil est reconnu ; sinon dans un seau commun à tous les inconnus. Mêmes valeurs
   qu'aujourd'hui : 300 par minute, 10 pour ce qui modifie.
3. **Contrôler `Origin`** pour ce qui modifie : 403 `WRONG_ORIGIN`.
4. **Refuser** : 401 `SIGN_IN_REQUIRED`, sauf route déclarée ouverte avec sa raison.

Elles sont déclarées dans un seul module, et un test HTTP prouve leur ordre. Les gardes 1, 3 et 4 existent dès la PR 2, sur
les seules routes d'accès : `DELETE /api/sessions` ne doit jamais avoir été ouverte. La PR 4 les étend à tout.

L'ordre compte : refuser avant de limiter laisserait les inconnus frapper sans être comptés. Limiter avant de reconnaître les
mettrait dans le même seau que l'utilisateur. Contrepartie assumée : un faux cookie bien formé coûte une lecture en base.

**Une route est testée comme fermée par énumération** : un test parcourt toutes les routes de l'application et échoue si l'une
répond sans session, hors d'une liste écrite dans le test.

Le refus arrive avant la lecture du corps d'un envoi. Le navigateur peut alors voir une coupure plutôt qu'un 401 : l'écran
attend donc la fin de la vérification avant d'envoyer, et la refait après un échec réseau.

## 7. Les images

**Décision** : `private, no-cache` avec un `ETag` tiré de l'identifiant. Le navigateur redemande avant de réafficher ; la garde
passe, puis l'API répond 304 sans lire le bucket. Les autres réponses portent `private, no-store`, posé avant le routage
pour couvrir aussi les 404.

Ce changement part **avec la nouvelle adresse** (PR 1). Les images déjà gardées un an le sont sous l'adresse `run.app`, que
le nouveau front ne demande plus.

Hosting relaie `If-None-Match` et laisse passer le 304 : vérifié en production le 25/12/2026, à travers `web.app`. La photo
fait 86 Ko à la première vue, 0 octet à la suivante.

Une page quittée puis retrouvée par « retour » peut revenir telle quelle, sans aucune requête. Le shell revérifie l'accès
quand la page est restaurée ainsi (`pageshow`, `persisted`).

## 8. Une analyse de plus de 60 secondes (FR-018)

L'essai a reçu un 502 de Hosting ; sa documentation annonce 504. **Tout 5xx dont le corps n'est pas le JSON de l'API** (avec
son `statusCode`) est donc une réponse perdue, pas un échec. L'écran relit alors `GET /api/shelf-photos/{id}` toutes les 3 secondes, dans la limite des 2 minutes comptées depuis le début.

**Il manque une information** : pendant une relance, l'envoi reste « en échec » jusqu'au résultat. Le détail gagne un champ
`analysing` (une analyse est ouverte depuis moins que la durée de son bail, 5 minutes), sans quoi l'écran annoncerait un échec déjà ancien. Jamais de second `POST` : il
lancerait une analyse payante. Le même traitement vaut pour l'envoi et pour la relance depuis l'historique.

Aucune autre route n'approche 60 secondes : la réconciliation s'arrête à 18 secondes, une fiche à 5.

## 9. L'état d'accès dans le front

- Le shell demande `GET /api/session` à l'ouverture. Une marque dans `localStorage` choisit l'écran d'attente (FR-021).
- Le shell passe aux slices leurs fonctions d'API déjà liées à un `fetch` qui signale les 401. Aucune slice ne connaît
  l'accès, et il n'y a pas d'état global.
- Au premier 401, le shell démonte le contenu et montre la connexion.
- Hosting répond aussi sur `firebaseapp.com`, où toute connexion échouerait au contrôle d'`Origin`. Au démarrage, le front y
  renvoie vers `web.app`, fragment compris (PR 1).

**Une page restaurée** n'affiche rien avant la réponse : son contenu reste monté, caché, et reparaît tel quel si l'accès est
confirmé. Sans réseau, il est retiré : rien ne prouve que l'appareil n'a pas été déconnecté.

**Un accès qui n'a pas pu être vérifié n'arrête aucune requête** : l'API est seule juge, et son échec a ses propres mots.

**Les lectures partent avec la vérification**, et seule leur réponse attend : la page s'ouvre aussi vite qu'avant (SC-006). Ce
qui modifie n'est envoyé qu'après. Le délai de chaque requête vaut aussi pour cette attente.

**Photo gardée** : en mémoire tant que la page vit ; écrite aussi dans IndexedDB dès que l'accès est fermé, et effacée quand il
s'ouvre. Entre les deux, l'utilisateur peut recharger la page, renoncer ou se tromper de compte sans la perdre. En octets et
non en `File`, dont la tenue dans Safari est moins sûre. Une marque dans `sessionStorage` dit qu'une photo était attendue, pour
pouvoir annoncer sa perte. Une photo est oubliée **dès qu'elle est enregistrée**, avant son analyse : renvoyée, elle serait payée
deux fois.

**Pendant qu'une photo part**, l'écran d'envoi reste monté, caché, quel que soit l'écran où va l'utilisateur : redessiné, il
proposerait la même photo une seconde fois. Si l'envoi échoue entre-temps, la photo est toujours là au retour.

**L'appareil photo reste ouvert pendant la vérification.** Si l'accès est refusé à ce moment-là, le champ a quitté la page quand la
photo arrive, et React n'entend plus rien de lui. `PhotoPicker` écoute donc le champ lui-même. **Limite** : une page fermée n'efface rien. Passé une heure, la photo n'est plus proposée, et
elle est effacée à l'ouverture suivante ; FR-022 le dit ainsi.

## 10. Le bouton de Google

Google admet un libellé traduit, dans ses deux versions, claire (fond blanc) et sombre (fond `#131314`), avec son logo en
couleurs, inchangé. Règles relues le 29/12/2026, avant de coder l'écran. **Décision** : les suivre toutes, à la hauteur et à
l'arrondi de nos boutons, dont elles ne disent rien.

- **Couleurs** hors tokens, imposées par la marque, avec leur raison dans le code. Le bouton tient la place de l'action primaire :
  l'écran n'en a pas d'autre.
- **Police** : « The button font is Google Sans Medium », sans exception prévue. On prévoyait de garder la nôtre ; Google Sans
  est désormais libre (OFL) et se sert depuis l'application (`@fontsource/google-sans`, une graisse, 23 Ko). Le navigateur ne la
  charge que si le bouton est à l'écran.
- **Logo** : la version en dégradé, seule admise. Le SVG officiel la dessine avec du HTML embarqué (`foreignObject`), que tous les
  navigateurs n'affichent pas dans une image. `google-g.png` est ce SVG sans son bouton, rendu en 80 × 80 sur fond transparent, et
  comparé aux PNG officiels, clair et sombre : seul l'anticrénelage des bords diffère.
- **« Choisir un autre compte »** n'est pas un des libellés admis : ce bouton-là est le nôtre, sans logo.

## 11. Publier le front sur Hosting

**Décision** : un petit outil du dépôt, `tools/site-publisher`, qui appelle l'API REST de Hosting : créer une version avec
sa configuration, déclarer les fichiers, envoyer ceux qui manquent, finaliser, publier. L'essai a suivi ce chemin, sans
fichiers. L'outil travaille en deux temps, préparer puis mettre en ligne (§ 13).

**Raison** : `firebase-tools` fait la même chose avec un très grand arbre de dépendances, lancé avec l'identité de
production. Terraform décrit le site mais ne sait pas envoyer de fichiers.

**Configuration** : `/api/**` relayé vers Cloud Run ; `/assets/**` gardé un an ; la page en `no-cache` ; `frame-ancestors 'none'`
et `nosniff` partout. Une version se publie d'un bloc, et revenir en arrière, c'est republier la précédente.

## 12. Terraform et Firebase

- Relevé du 25/12/2026 : le projet Google n'héberge que pick-a-book, comme le dit l'ADR 0016.
- **Ajouter Firebase au projet** est définitif et demande des droits larges : `google_firebase_project` va dans
  `infra/envs/prod-identities`, appliqué à la main. La CI n'a pas ces droits.
- **Le site** est un module `firebase-site`, dans `infra/envs/prod`. L'identité d'`apply` reçoit `firebasehosting.admin`, celle de
  `plan` `firebasehosting.viewer`. Celle de déploiement reçoit aussi `firebasehosting.admin`, son seul rôle sur tout le projet :
  il permet également de supprimer le site. **Un rôle limité à la publication n'est pas possible** : Google n'accepte pas de
  rôle sur mesure pour Hosting, et n'en propose pas de plus étroit. **Le nom d'un site supprimé est perdu pour
  toujours**, pour nous comme pour les autres : il faudrait une autre adresse, et la redéclarer chez Google. Accepté : cette
  identité n'agit que depuis `main`, dans un workflow lancé à la main.
- **Fait le 25/12/2026** : Firebase est ajouté. Il a créé un site par défaut au nom du projet, qu'on n'utilise pas, activé d'autres
  API Firebase, et créé deux comptes de service. L'un est géré par Google. **L'autre, `firebase-adminsdk`, peut prendre l'identité
  de tout compte de service du projet** (`serviceAccountTokenCreator`) : on ne s'en sert pas, ses deux rôles lui ont été retirés le même jour (T007).
- Le nom du site est unique au monde, et fixe l'adresse de retour déclarée chez Google. `pick-a-book` était libre le
  25/12/2026 ; il n'est réservé qu'à la création du site.
- Les secrets sont créés vides par la PR 1 et remplis à la main avant la PR 2 : une révision qui cite un secret sans valeur
  ne démarre pas. La liste des comptes autorisés est un secret elle aussi, jamais une variable Terraform.
- La liste est lue au démarrage de **chaque instance**, pas de chaque révision : une nouvelle valeur prend effet au prochain
  réveil, ou tout de suite avec une nouvelle révision. **Une valeur refusée coupe donc toute l'application**, l'ancienne
  révision comprise, dès qu'elle se réveille. Le mode d'emploi le dit. Une valeur refusée au
  démarrage n'est **jamais recopiée** dans le message d'erreur, contrairement à `OWNER_ID` : ce serait une adresse dans les
  journaux (FR-012).

## 13. Passer à la nouvelle adresse, et revenir en arrière

- **`WEB_ORIGIN` ne change qu'avec la PR 2.** Le changer dès la PR 1 couperait l'ancien front au moment de l'`apply`, bien avant
  que le nouveau existe. Le nouveau front partage l'adresse de l'API et se passe de CORS : il n'en a pas besoin. Le CORS est
  retiré avec la PR 2.
- L'ancien front casse quand l'API passe sous `/api`, jusqu'à la publication qui suit. Le déploiement **prépare donc le site
  avant de toucher à l'API** : un refus de Hosting (droits, relais, fichiers) arrête tout avant elle. Il ne reste après elle que
  la mise en ligne, qu'on relance si elle échoue.
- **Au premier déploiement seulement**, si la mise en ligne échoue durablement : renvoyer le trafic vers la révision précédente
  de l'API rétablit l'application à l'ancienne adresse, dont le front n'est remplacé qu'en tout dernier.
- **Premier déploiement, le 25/12/2026** : passé du premier coup. L'ancienne adresse a été coupée environ une minute. L'identité
  de la CI n'a aucun rôle Cloud Run au niveau du projet : `run.developer` sur le service de l'API suffit pour relayer vers lui,
  inutile d'ajouter `run.viewer`.
- **Après la PR 4, revenir à une version antérieure rouvrirait l'application à tous**, par `run.app` aussi. `deploy.yml` refuse
  donc tout commit qui ne contient pas la garde. Le retour par le trafic Cloud Run échappe à ce contrôle : `infra/README.md`
  l'interdit vers une révision d'avant la fermeture.

## 14. Vitesse d'ouverture, avant la connexion (SC-006)

Mesuré le 29/12/2026 sur la production (`46d3183`), application réveillée, avant les écrans de connexion : Chromium sans
interface, 360 px, depuis le Mac de l'auteur.

| Quoi | Mesures | Médiane | 90ᵉ centile |
|---|---|---|---|
| Ouvrir `#/historique`, jusqu'au premier envoi affiché | 20 | 239 ms | 382 ms |
| Lire `GET /api/shelf-photos?limit=20` | 50 | 66 ms | 104 ms |

C'est la référence de T076, à refaire de la même façon après la PR 4. Elle est prise avant la PR 3 et non avant la PR 4 : c'est la
PR 3 qui ajoute la vérification à l'ouverture d'une page.
