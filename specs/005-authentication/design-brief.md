# Design Brief : se connecter, attendre, se déconnecter

> Brief issu de `/impeccable shape` (skill épinglé `skill-v4.8.0`), pour la [spec 005](spec.md) (US1 à US3).
> **Confirmé par l'auteur le 2026-12-25** ; il avait choisi la veille l'écran d'envoi disponible pendant la vérification
> et un petit écran « Accès » pour se déconnecter. Contexte produit : [`PRODUCT.md`](../../apps/web/PRODUCT.md) ; système
> visuel : [`DESIGN.md`](../../apps/web/DESIGN.md) ; autorité sur les tokens :
> [note 0002](../../docs/decisions/0002-grandes-lignes-du-design-system.md). Aucun token ni couleur n'est créé.

## 1. Public et mode

- **Qui** : l'auteur, debout devant l'étagère, qui rouvre l'application après une pause ; une fois par appareil, il se
  connecte ; très rarement, il ferme un accès, sans doute inquiet parce qu'il a perdu son téléphone.
- **Aussi** : un inconnu qui a trouvé l'adresse. Il doit comprendre que l'application est privée, et rien de plus.
- **Mode : Operate.** Une bonne connexion est celle qu'on oublie.

## 2. Résultat attendu

- Sur un appareil déjà connecté, **la vérification ne se voit pas** : il choisit sa photo comme avant.
- Sur un appareil neuf, il entre en deux touchers : le bouton, puis son compte.
- Téléphone perdu : il trouve « Déconnecter tous les appareils » sans chercher, et sait que c'est fait.

## 3. Direction retenue

Le monde visuel reste « La fiche de catalogue » : même colonne, même titre, aucun décor. Pas d'illustration de cadenas, de
fenêtre flottante ni de page d'accueil.

1. **L'écran d'envoi d'abord, la vérification derrière**, sur un appareil où il s'est déjà connecté.
2. **Un écran de connexion à une seule action**, à la place du contenu, dans le cadre habituel.
3. **Un écran « Accès »**, atteint par un lien discret au bas de chaque page.

## 4. Les trois écrans

### Connexion

| # | Contenu | Présentation |
|---|---|---|
| 1 | Nom de l'application, accroche | Le cadre actuel, sans le lien de navigation |
| 2 | Une phrase : l'application est privée, il faut un compte autorisé | Texte courant |
| 3 | Message d'un essai précédent, s'il y en a un | `Alert`, au-dessus du bouton |
| 4 | « Se connecter avec Google » | Pleine largeur, seule action primaire, avec le logo que Google impose |

Une photo attend d'être envoyée : la phrase dit qu'elle est gardée. Elle n'est pas montrée.

### Attente

- **Appareil déjà connecté, écran d'envoi** : rien de particulier. L'écran d'envoi, son lien « Historique », tout est là.
- **Appareil déjà connecté, historique ou envoi** : le cadre, puis l'attente que ces écrans montrent déjà.
- **Autre appareil** : le cadre, puis une ligne « Ouverture de l'application… » avec le `Spinner`.

### Accès

Un intertitre « Accès », puis deux actions, chacune sous une phrase qui dit ce qu'elle fait :

1. « Se déconnecter de cet appareil », en contour. Effet immédiat, sans confirmation : se reconnecter prend deux touchers.
2. « Déconnecter tous les appareils », en contour. La phrase dit quand s'en servir (téléphone perdu ou prêté) et que cet
   appareil sera déconnecté aussi. **Une confirmation sur place** remplace le bouton : « Tout déconnecter » et « Annuler ».

L'écran ne montre pas l'adresse du compte : l'application ne la garde pas.

## 5. Périmètre et limites

- **Cible** : le cadre de l'application (`src/app/`) et une slice nouvelle pour la connexion et l'accès.
- **Intact** : l'envoi, la liste des livres, les fiches, l'historique, hors ce que dit le tableau des états.
- **À ne pas faire** :
  - un écran de connexion qui clignote avant de disparaître sur un appareil reconnu ;
  - une fenêtre par-dessus le contenu quand l'accès expire : le contenu ne doit plus être là ;
  - envoyer d'office la photo gardée : une analyse se paie, c'est l'utilisateur qui la relance ;
  - dire à un inconnu quel compte aurait marché, ou qui est le propriétaire ;
  - du rouge pour « Déconnecter tous les appareils » : ce n'est ni un échec, ni une perte de données.

## 6. États

| État | Ce que voit l'utilisateur |
|---|---|
| Accès confirmé | Rien ne change à l'écran. |
| Accès refusé, photo choisie ou envoyée trop tard | L'écran de connexion, avec la phrase sur la photo gardée. |
| Accès refusé, ailleurs | L'écran de connexion ; après la connexion, retour à la page demandée. |
| Départ vers Google | Le bouton devient inactif, avec « Ouverture de Google… ». |
| Retour avec une photo gardée | L'écran d'envoi, l'aperçu, « Analyser la photo » prêt. |
| Photo gardée introuvable | L'écran d'envoi, et une phrase : la photo n'a pas pu être gardée, il faut la reprendre. |
| L'utilisateur renonce chez Google | L'écran de connexion, sans message. |
| Compte non autorisé | « Ce compte n'a pas accès à l'application. » Le bouton devient « Choisir un autre compte ». |
| Google ou l'application ne répond pas | Une phrase pour chaque cas, et le bouton pour réessayer. |
| Pas de réseau à l'ouverture, appareil déjà connecté | L'écran d'envoi reste utilisable ; l'échec se dit à l'envoi, comme aujourd'hui. |
| Pas de réseau à l'ouverture, autre appareil | Une phrase sur le réseau et « Réessayer », pas l'écran de connexion. |
| Google refuse le navigateur intégré d'une autre application | C'est Google qui l'affiche. L'écran de connexion le prévient en une phrase, seulement s'il reconnaît ce navigateur. |
| Déconnexion en cours | Le bouton touché attend ; l'autre est inactif. |
| Appareil déconnecté | L'écran de connexion, avec « Cet appareil est déconnecté. » ou « Tous les appareils sont déconnectés. » |
| « Tout déconnecter » depuis un appareil déjà déconnecté | L'écran de connexion, et une `Alert` : les autres sont peut-être encore connectés. Jamais « Tous les appareils sont déconnectés », qui serait faux. |
| Déconnexion impossible (réseau) | Une `Alert` et « Réessayer ». Elle dit que la déconnexion **n'est pas confirmée** : la demande a pu aboutir et sa réponse se perdre. Refusée par la limite, elle dit que rien n'a été déconnecté. Si l'utilisateur a quitté l'écran, il y est ramené. |
| Analyse de plus de 60 s | La même attente que d'habitude, sans changement visible, jusqu'aux 2 minutes prévues. |

## 7. Interaction et mise en page

- **Lien « Accès »** : texte secondaire, 44 px de haut, au bas de la page, absent de l'écran de connexion. Il n'est pas dans
  la navigation du haut, réservée au geste courant.
- **Adresse propre** (`#/acces`) : « retour » ramène à la page d'avant.
- **Focus** : à l'arrivée d'un écran qui en remplace un autre, il va sur son intertitre ou son message. À l'ouverture de la
  confirmation, il va sur « Annuler ».
- **Annonces** : attentes et déconnexions dans un `<output>` ; seuls les échecs sont des alertes.
- **Plusieurs onglets** : un onglet dont l'accès est fermé passe à la connexion à sa prochaine demande, pas avant.
- 360 px d'abord, même structure au-delà. À 200 % de taille de texte, les boutons s'allongent sur deux lignes.

## 8. Contraintes et décisions à ne pas inventer

- **Composants** : `Button`, `Alert` et `Spinner` existent. Le bouton de Google suit ses règles de marque : libellé et logo
  officiels, fichier servi par l'application, lisible en clair et en sombre.
- **Se souvenir qu'on s'est connecté** : une simple marque dans le navigateur, sans valeur de preuve (FR-021).
- **Photo gardée** : sur l'appareil seulement, une heure au plus (FR-022).
- **Développement** : la connexion factice se présente comme telle, avec son propre libellé.
- **Textes** : catalogues fr et en de la slice, vouvoiement, typographie française.
- **Accessibilité** : WCAG 2.2 AA en clair et en sombre.
- **Ouvert, à ne pas trancher en codant** :
  - les phrases exactes (passe `/impeccable clarify`) ;
  - la version du bouton de Google en mode sombre, et sa place dans la règle de l'action primaire unique ;
  - la tenue de la photo gardée dans Safari, à vérifier sur un vrai navigateur.
