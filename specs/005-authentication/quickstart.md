# Quickstart : vérifier l'authentification

Contrat : [contracts/access-api.md](contracts/access-api.md). Démarrage habituel : `docker compose up db bucket`, `yarn api`,
`yarn web`. Le front et l'API répondent alors tous deux sur `http://localhost:4200`.

## 1. Se connecter (US1), connexion factice

1. Ouvrir `http://localhost:4200/#/historique` dans une fenêtre privée : l'écran de connexion, aucun contenu.
2. Se connecter : retour à l'historique. Recharger : rien n'est redemandé.
3. Choisir une photo, vider `access_sessions`, toucher « Analyser la photo » : la connexion, puis l'aperçu revenu, et
   **aucune analyse partie seule**.

## 2. Rester dehors (US2)

```bash
curl -si localhost:4200/api/shelf-photos                 # 401
curl -si localhost:4200/api/shelf-photos/$ID/photo       # 401, même corps pour un id inventé
curl -si -X POST localhost:4200/api/sign-in              # 403 : pas d'Origin
```

Redémarrer avec `ALLOWED_ACCOUNTS=quelquun@example.test` : l'appareil reconnu ne l'est plus, et la connexion dit que le
compte n'a pas accès.

## 3. Reprendre la main (US3)

Deux navigateurs connectés. « Déconnecter tous les appareils » dans l'un : l'autre retombe sur la connexion à sa prochaine
demande, et ses vignettes ne s'affichent plus.

## 4. En production, à la livraison

À faire dans l'ordre des PR ; la PR 1 se vérifie avant toute connexion.

| Quoi | Comment | Critère |
|---|---|---|
| Hosting relaie `Origin` | Une requête à travers `web.app` avec l'ancienne origine : le CORS, encore là, y répond | PR 1 |
| Une image déjà vue revient en 304 | Deux affichages, onglet réseau | PR 1 |
| `firebaseapp.com` mène à `web.app`, page comprise | Ouvrir l'historique par cette adresse | PR 1 |
| Le cookie tient après fermeture du navigateur | Safari et Chrome, connexion par l'adresse de retour | PR 2 |
| L'ancienne adresse mène à la nouvelle | Ouvrir un favori de l'historique | FR-017 |
| Un nouvel appareil entre en moins de 15 s | Chronomètre, sur le téléphone | SC-003 |
| Le lendemain, puis un mois après, rien n'est redemandé | Safari et Chrome | SC-002 |
| La photo gardée survit au passage chez Google | Safari et Chrome | FR-009 |
| Tout est refusé sans connexion | Chaque route, par `web.app` **et** par `run.app` | SC-001 |
| Ni cookie, ni adresse de compte dans les journaux et une sauvegarde | Recherche de la valeur exacte | SC-005 |
| Écart de durée d'une lecture, avant et après | 50 requêtes, API réveillée | SC-006 |

**L'auteur n'a pas d'iPhone** : Safari se vérifie sur Mac. Ce que Safari fait sur un iPhone restera « non vérifié » dans la PR.
