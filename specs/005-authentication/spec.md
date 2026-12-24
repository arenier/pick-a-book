# Feature Specification: Authentification

**Feature Branch**: `[005-authentication]`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Protéger l'application avant d'y mettre ma bibliothèque et mes envies. On l'appelle
Authentification plutôt que code d'accès, ça permettra de la faire évoluer." Puis, le même jour : "Si on fait une
connexion via Google ?" et "On peut pas avoir une URL un peu moins générique ?"

> **Vocabulaire.** Un **compte autorisé** est un compte Google que le propriétaire de l'application a inscrit dans sa
> configuration. Un **appareil reconnu** est un navigateur où un compte autorisé s'est connecté, et qui n'a plus à le
> refaire.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ouvrir l'application sur mon téléphone (Priority: P1)

L'utilisateur ouvre l'application pour la première fois sur son téléphone. Elle lui propose de se connecter avec
Google. Il choisit son compte, déjà présent sur le téléphone, et arrive sur l'écran d'envoi. Les fois suivantes,
l'application s'ouvre directement.

**Why this priority**: Sans elle, protéger l'application la rendrait inutilisable. En ressourcerie, debout et
d'une main, il ne doit rien avoir à saisir.

**Independent Test**: Ouvrir l'application sur un appareil neuf, se connecter, fermer, rouvrir le lendemain : elle ne
redemande rien.

**Acceptance Scenarios**:

1. **Given** un appareil inconnu, **When** l'utilisateur ouvre une adresse de l'application, **Then** seul l'écran de
   connexion s'affiche, sans rien montrer du contenu.
2. **Given** l'écran de connexion, **When** il se connecte avec un compte autorisé, **Then** il arrive à l'adresse
   qu'il avait demandée.
3. **Given** un appareil reconnu, **When** il rouvre l'application, **Then** elle s'ouvre sans rien demander ni passer
   par Google.
4. **Given** un appareil où il s'est déjà connecté et une application en veille, **When** il la rouvre, **Then** il peut
   choisir sa photo aussitôt, pendant que l'accès se vérifie ; l'écran de connexion n'apparaît que si l'accès est
   refusé.
5. **Given** la page de Google, **When** il renonce, **Then** il revient à l'écran de connexion, sans message
   d'erreur.

---

### User Story 2 - Garder les autres dehors (Priority: P1)

Quelqu'un trouve l'adresse de l'application, ou celle d'une photo. Il n'obtient rien : ni envoi, ni photo, ni
livre, et il ne peut pas lancer d'analyse aux frais de l'utilisateur. Se connecter avec son propre compte Google n'y
change rien.

**Why this priority**: C'est la raison d'être de la feature. L'accès était ouvert par choix (spec 002, FR-012) ;
il ne peut plus l'être avec une bibliothèque et des envies personnelles.

**Independent Test**: Sans se connecter, puis connecté à un compte non autorisé, demander chaque adresse de
l'application, y compris une photo et une vignette qui existent, et vérifier que tout est refusé.

**Acceptance Scenarios**:

1. **Given** un appareil inconnu, **When** il demande un envoi, une photo, une vignette ou une fiche qui existe,
   **Then** la demande est refusée, avec la même réponse que si rien n'existait à cette adresse.
2. **Given** un appareil inconnu, **When** il envoie une photo ou lance une analyse, **Then** rien n'est enregistré ni
   dépensé.
3. **Given** un compte Google non autorisé, **When** il se connecte, **Then** l'écran dit que ce compte n'a pas accès
   et propose d'en choisir un autre ; l'appareil reste inconnu, et rien n'est gardé de ce compte.

---

### User Story 3 - Reprendre la main (Priority: P2)

L'utilisateur a perdu son téléphone. Depuis un autre appareil, il déconnecte tous les appareils d'un geste. Sur un
appareil qui n'est pas le sien, il peut aussi se déconnecter de celui-là seulement.

**Why this priority**: Un accès qu'on ne peut pas retirer finit par ne plus protéger. Mais le besoin est rare.

**Independent Test**: Reconnaître deux appareils, tout déconnecter depuis l'un, et vérifier que les deux demandent de se
reconnecter.

**Acceptance Scenarios**:

1. **Given** deux appareils reconnus, **When** l'utilisateur déconnecte tous les appareils, **Then** aucun n'accède
   plus au contenu sans se reconnecter, y compris aux photos qu'il avait déjà affichées.
2. **Given** un appareil reconnu, **When** l'utilisateur s'y déconnecte, **Then** le contenu disparaît de l'écran et la
   connexion est redemandée, sur cet appareil seulement.
3. **Given** un appareil reconnu, **When** son compte est retiré des comptes autorisés, **Then** il n'accède plus au
   contenu.

---

### Edge Cases

- **L'accès expire pendant l'usage** : une photo déjà choisie et pas encore envoyée n'est pas perdue, même si la
  connexion fait quitter la page ; l'utilisateur reprend où il en était.
- **Pas de réseau** au moment de se connecter : l'écran parle du réseau, pas d'un compte refusé.
- **Google indisponible** : un appareil déjà reconnu continue de fonctionner ; seule une nouvelle connexion attend.
- **Page ouverte depuis une autre application** (messagerie, réseau social) : Google peut y refuser la connexion ;
  l'écran invite à ouvrir l'adresse dans le navigateur.
- **Retour en arrière, ou page de retour rechargée** après la connexion : l'utilisateur arrive dans l'application ou
  sur l'écran de connexion, jamais sur une erreur sans issue.
- **Connexion abandonnée ou lancée deux fois** : une connexion inachevée ne ferme pas l'accès d'un appareil déjà
  reconnu.
- **Plusieurs onglets** : se déconnecter dans l'un ferme aussi l'accès des autres à leur prochaine demande.
- **Aucun compte autorisé configuré** en production : l'application ne démarre pas, plutôt que de s'ouvrir à tous.
- **Navigation privée, ou stockage effacé** : l'appareil redevient inconnu, sans message d'erreur.
- **Ancienne adresse gardée en favori** : elle mène à la nouvelle.
- **Envois faits avant la feature** : ils sont toujours là, une fois connecté.

## Requirements *(mandatory)*

### Functional Requirements

**Fermer l'accès**

- **FR-001**: Tout contenu et toute action de l'application DOIVENT être refusés à un appareil non reconnu : envois,
  photos, vignettes, livres, fiches, analyses et relances, par quelque adresse qu'on les demande. Restent ouverts la
  page elle-même, la connexion et le contrôle de bonne santé, qui ne dit rien du contenu.
- **FR-002**: Un refus NE DOIT PAS permettre de savoir si ce qui est demandé existe : la réponse est la même dans les
  deux cas.
- **FR-003**: Une adresse ajoutée à l'avenir DOIT être protégée d'office ; l'ouvrir DOIT être un choix explicite.

**Se connecter**

- **FR-004**: L'utilisateur DOIT pouvoir se connecter avec un compte Google, et seuls les comptes autorisés DOIVENT
  être acceptés.
- **FR-005**: La connexion DOIT faire reconnaître l'appareil. Il le reste tant qu'il sert, sans repasser par Google, et
  est oublié après 180 jours sans usage.
- **FR-006**: L'application NE DOIT demander à Google que de quoi identifier le compte : ni accès au courrier, aux
  contacts ou aux fichiers. Elle ne garde ni le nom, ni la photo de profil.
- **FR-007**: Après la connexion, l'utilisateur DOIT revenir à l'adresse demandée, et seulement à une adresse de
  l'application.
- **FR-008**: Compte non autorisé, réseau absent, Google indisponible et panne DOIVENT avoir chacun leur message.
- **FR-009**: Une photo choisie et pas encore envoyée DOIT survivre à la connexion quand l'accès expire.

- **FR-021**: Tant que l'accès se vérifie, un appareil où quelqu'un s'est déjà connecté DOIT laisser choisir une photo, et
  NE DOIT montrer aucun contenu. Se souvenir qu'on s'y est connecté n'est pas une preuve d'accès : cela ne choisit que
  l'écran affiché en premier. Tout autre appareil montre une attente, puis l'écran de connexion.
- **FR-022**: Une photo gardée le temps de se connecter reste sur l'appareil. Elle DOIT être oubliée une fois envoyée,
  remplacée ou abandonnée, et à la déconnexion. Passé une heure, elle NE DOIT PLUS être proposée ; elle est effacée à
  l'ouverture suivante de l'application.

**Protéger l'accès**

- **FR-010**: Ce qui prouve qu'un appareil est reconnu NE DOIT apparaître ni dans une adresse, ni dans les journaux, ni
  dans le dépôt, et NE DOIT PAS être lisible par les scripts de la page. Ce que Google fait passer par l'adresse au
  retour NE DOIT servir qu'une fois, et NE DOIT PAS suffire à lui seul pour entrer.
- **FR-011**: Le système NE DOIT garder cette preuve que sous une forme à sens unique : qui lirait la base ou une
  sauvegarde ne DOIT PAS pouvoir entrer dans l'application.
- **FR-012**: Les adresses des comptes autorisés sont des données personnelles : elles NE DOIVENT figurer ni dans le
  dépôt, ni dans les journaux.
- **FR-013**: En production, l'application NE DOIT PAS démarrer sans compte autorisé ni sans de quoi parler à Google. En
  développement, une connexion factice suffit ; elle NE DOIT PAS pouvoir être activée en production.

- **FR-020**: Ce que fait un inconnu NE DOIT PAS gêner un appareil reconnu : les limites de requêtes d'un appareil
  reconnu ne sont pas partagées avec les autres visiteurs. Les demandes des inconnus, connexions comprises, DOIVENT
  rester plafonnées, même si leur origine est falsifiée.

**Reprendre la main**

- **FR-014**: L'utilisateur DOIT pouvoir se déconnecter d'un appareil, ou de tous à la fois.
- **FR-015**: Retirer un compte des comptes autorisés DOIT fermer l'accès de ses appareils.
- **FR-016**: Après une déconnexion, l'application NE DOIT PLUS afficher une photo ou une vignette gardée par le
  navigateur sans vérifier d'abord que l'appareil est reconnu.

**Adresse et contenu**

- **FR-017**: L'application DOIT avoir une adresse courte, à son nom, qu'elle ne partage avec aucun autre site.
  L'ancienne DOIT mener à la nouvelle.
- **FR-018**: Une analyse trop longue pour que sa réponse revienne à l'écran NE DOIT PAS être annoncée comme une panne :
  l'écran DOIT continuer d'attendre et montrer le résultat dès qu'il existe, sans lancer une seconde analyse, dans la
  limite des 2 minutes de la spec 001 (FR-004). Au-delà, il dit que l'analyse prend trop de temps, comme aujourd'hui.
- **FR-019**: Le contenu DOIT rester rattaché à son propriétaire, comme aujourd'hui, pour que d'autres façons de se
  connecter puissent s'ajouter sans déplacer les données.

### Key Entities

- **Compte autorisé**: un compte Google, inscrit par le propriétaire hors de l'application.
- **Appareil reconnu**: un navigateur, avec le compte qui s'y est connecté et la date de son dernier usage. Oublié à la
  déconnexion, au retrait du compte, ou après 180 jours sans usage.
- **Propriétaire**: celui à qui appartient le contenu ; un seul, déjà en place depuis la spec 001. Tous les comptes
  autorisés voient son contenu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sans connexion, comme avec un compte non autorisé, 100 % des adresses qui donnent un contenu ou
  déclenchent une action sont refusées.
- **SC-002**: Sur un appareil utilisé au moins une fois par mois, la connexion n'est jamais redemandée, sauf
  déconnexion, retrait du compte ou données effacées par le navigateur. Vérifié sur Safari et sur Chrome.
- **SC-003**: Sur un téléphone où le compte Google est déjà présent, un nouvel appareil est ouvert en moins de 15
  secondes et sans rien saisir.
- **SC-004**: Après une déconnexion de tous les appareils, plus aucun n'accède au contenu au bout d'une minute.
- **SC-005**: Une recherche de la preuve d'un appareil reconnu dans les journaux, les adresses, la base et une sauvegarde
  ne trouve rien ; celle de l'adresse d'un compte autorisé dans le dépôt et les journaux non plus.
- **SC-006**: Sur un appareil reconnu, et une fois l'application réveillée, aucun écran ne s'ouvre plus lentement
  qu'avant de façon perceptible (moins de 100 millisecondes d'écart).

## Assumptions

- **Google remplace le code d'accès**, d'abord retenu : rien à retenir ni à prêter, la double vérification du compte
  Google en plus, et ni générateur de code ni limite d'essais à construire. Décision du porteur du projet le
  24/12/2026.
- **Un seul propriétaire.** Autoriser un second compte lui ouvre le même contenu. Des contenus séparés relèvent du
  parking (« Comptes utilisateurs réels, et suites de l'authentification »).
- **Les comptes autorisés se règlent hors de l'application**, comme les autres réglages du projet.
- **Perdre son compte Google, c'est perdre l'accès** : le propriétaire en autorise alors un autre. Le contenu ne dépend
  pas du compte.
- **Cette spec remplace l'accès ouvert** décidé dans la spec 002 (FR-012) : le risque y était jugé acceptable pour des
  photos d'étagères, il ne l'est plus pour une bibliothèque et des envies.
- **Elle est livrée avant la spec 006**, qui apporte les premières données personnelles.
- **Les photos sont aujourd'hui gardées un an par le navigateur** (spec 002) : FR-016 oblige à revoir cette règle.
- **Le réveil de l'application** (environ 6 secondes après une pause) existe déjà aujourd'hui ; il retarde désormais le
  moment où l'on sait si l'appareil est reconnu. Le raccourcir est un sujet à part.
- **FR-018 vient du changement d'adresse** : le nouvel hébergement coupe une réponse au bout de 60 secondes
  ([ADR 0016](../../docs/adr/0016-front-et-api-a-la-meme-adresse.md)). L'analyse la plus longue des sept jours
  précédant cette spec a pris 33 secondes : le cas est rare.
- **Les choix techniques** sont dans l'[ADR 0016](../../docs/adr/0016-front-et-api-a-la-meme-adresse.md) (l'adresse) et
  l'[ADR 0017](../../docs/adr/0017-connexion-google-et-session-par-cookie.md) (la connexion).
- **Le nom exact de l'adresse** dépend de ce qui est libre à la création ; `pick-a-book.web.app` est visé. Un domaine
  payant pourra s'y ajouter.
- **Hors scope** : plusieurs propriétaires, partage d'un envoi, liste des appareils reconnus, autres services de
  connexion.
