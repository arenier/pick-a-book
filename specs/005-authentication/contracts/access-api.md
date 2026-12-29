# Contrat : accès

Toutes les routes de l'API passent sous `/api`, celles des specs 001 à 004 comprises ; leur contrat ne change pas pour le
reste. Une route est **fermée** sauf mention « ouverte ».

## Ce qui vaut partout

- **Refus** : 401, `code: SIGN_IN_REQUIRED`, la même réponse que la ressource existe ou non.
- **Requête qui modifie** : `Origin` doit valoir l'adresse du front, sinon 403, `code: WRONG_ORIGIN`.
- **Cache** : `private, no-store` sur toute réponse, erreurs comprises. Images : `private, no-cache` et un `ETag` ; 304 quand
  `If-None-Match` correspond, seulement pour un appareil reconnu.
- **Limite** : 429 `TOO_MANY_REQUESTS`, comptée par session, ou en commun pour tous les inconnus.
- `Set-Cookie` peut accompagner n'importe quelle réponse d'un appareil reconnu : c'est le renouvellement, une fois par jour au
  plus.

## `GET /api/session` — ouverte

Elle dit si l'appareil est reconnu. 204 : il l'est. 401 `SIGN_IN_REQUIRED` : il ne l'est pas.

## `POST /api/sign-in` — ouverte

```json
{ "returnTo": "#/historique" }
```

200, avec le cookie de la connexion en cours :

```json
{ "authorizationUrl": "https://accounts.google.com/…" }
```

- `returnTo` absent ou étranger à l'application : remplacé par `#/`.
- 409 `ALREADY_SIGNED_IN` : l'appareil est déjà reconnu, sa session ne bouge pas. Le front entre.

## `GET /api/sign-in/callback` — ouverte

L'adresse où Google ramène le navigateur. Elle répond **toujours 303** vers le front, jamais une page d'erreur :
un filtre propre à cette route traduit aussi la limite atteinte (429) et la panne (500), un test pour chacun.

| Cas | Destination | Cookie |
|---|---|---|
| Compte autorisé | `/{returnTo}` | Nouvelle session |
| Appareil déjà reconnu (page rechargée) | `/#/` | Inchangé |
| L'utilisateur a renoncé | `/{returnTo}` | Effacé |
| Compte non autorisé, adresse non vérifiée, ou ni Gmail ni Workspace | `/?signin=refused{returnTo}` | Effacé |
| Google muet ou en erreur | `/?signin=unavailable{returnTo}` | Effacé |
| Connexion inconnue, périmée ou déjà servie, ou `state` d'une autre | `/?signin=expired#/` | Inchangé |
| Preuve incohérente (`nonce`, émetteur, destinataire, expiration) | `/?signin=expired#/` | Effacé |
| Limite atteinte, base en panne | `/?signin=failed#/` | Inchangé |

Le front lit `signin`, puis le retire de l'adresse. Toute autre valeur est ignorée.

## `DELETE /api/session` — ouverte

Déconnecte cet appareil : 204, cookie effacé. Ouverte pour qu'un appareil déjà oublié reçoive la même réponse.

## `DELETE /api/sessions` — fermée

Déconnecte tous les appareils, celui-ci compris : 204, cookie effacé. **Un 401 ne vaut pas une déconnexion** : cet appareil avait
déjà perdu son accès, rien n'a été fermé, et les autres sont peut-être encore connectés.

## `GET /api/health` — ouverte

Inchangée, hors son préfixe. Non comptée par la limite.

## Ajout à la spec 002 : `GET /api/shelf-photos/{id}`

Un champ de plus, `analysing` (booléen) : une analyse de cet envoi est ouverte depuis moins de 5 minutes, la durée de son bail ;
`outcome` ne parle alors que de la
précédente. Le front s'en sert quand la réponse d'une analyse s'est perdue (research § 8).
