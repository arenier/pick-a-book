# Feature Specification: Authentification

**Feature Branch**: `[005-authentication]`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Protéger l'application par un code d'accès unique avant d'y mettre ma
bibliothèque et mes envies. On l'appelle Authentification plutôt que code d'accès, ça permettra de la faire
évoluer."

> **Vocabulaire.** Le **code d'accès** est un secret unique, connu du seul propriétaire de l'application. Un
> **appareil reconnu** est un navigateur où ce code a été saisi, et qui n'a plus à le redemander.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ouvrir l'application sur mon téléphone (Priority: P1)

L'utilisateur ouvre l'application pour la première fois sur son téléphone. Elle lui demande le code d'accès. Il
le saisit ou le laisse remplir par son gestionnaire de mots de passe, et arrive sur l'écran d'envoi. Les fois
suivantes, l'application s'ouvre directement.

**Why this priority**: Sans elle, protéger l'application la rendrait inutilisable. En ressourcerie, debout et
d'une main, il ne doit rien avoir à saisir.

**Independent Test**: Ouvrir l'application sur un appareil neuf, saisir le code, fermer, rouvrir le lendemain :
elle ne redemande rien.

**Acceptance Scenarios**:

1. **Given** un appareil inconnu, **When** l'utilisateur ouvre une adresse de l'application, **Then** seul l'écran
   du code s'affiche, sans rien montrer du contenu.
2. **Given** l'écran du code, **When** il saisit le bon code, **Then** il arrive à l'adresse qu'il avait demandée.
3. **Given** un appareil reconnu, **When** il rouvre l'application, **Then** elle s'ouvre sans rien demander.
4. **Given** l'écran du code, **When** il se trompe, **Then** l'écran dit que le code n'est pas le bon et le laisse
   recommencer, sans effacer l'écran ni parler d'une panne.

---

### User Story 2 - Garder les autres dehors (Priority: P1)

Quelqu'un trouve l'adresse de l'application, ou celle d'une photo. Il n'obtient rien : ni envoi, ni photo, ni
livre, et il ne peut pas lancer d'analyse aux frais de l'utilisateur.

**Why this priority**: C'est la raison d'être de la feature. L'accès était ouvert par choix (spec 002, FR-012) ;
il ne peut plus l'être avec une bibliothèque et des envies personnelles.

**Independent Test**: Sans code, demander chaque adresse de l'application, y compris une photo et une vignette qui
existent, et vérifier que tout est refusé.

**Acceptance Scenarios**:

1. **Given** un appareil inconnu, **When** il demande un envoi, une photo, une vignette ou une fiche qui existe,
   **Then** la demande est refusée, avec la même réponse que si rien n'existait à cette adresse.
2. **Given** un appareil inconnu, **When** il envoie une photo ou lance une analyse, **Then** rien n'est enregistré ni
   dépensé.
3. **Given** des essais répétés de codes faux, **When** leur nombre dépasse la limite, **Then** les suivants sont
   refusés pendant un temps, même justes, et les appareils déjà reconnus continuent de fonctionner.

---

### User Story 3 - Reprendre la main (Priority: P2)

L'utilisateur a perdu son téléphone, ou prêté le code. Il change le code : tous les appareils sont oubliés, et
seul le nouveau code les rouvre. Sur un appareil qui n'est pas le sien, il peut aussi se déconnecter.

**Why this priority**: Un secret qu'on ne peut pas changer finit par ne plus protéger. Mais le besoin est rare.

**Independent Test**: Reconnaître deux appareils, changer le code, et vérifier que les deux le redemandent et que
l'ancien ne marche plus.

**Acceptance Scenarios**:

1. **Given** deux appareils reconnus, **When** le code est changé, **Then** aucun n'accède plus au contenu sans le
   nouveau code, y compris aux photos qu'il avait déjà affichées.
2. **Given** un appareil reconnu, **When** l'utilisateur se déconnecte, **Then** le contenu disparaît de l'écran et le
   code est redemandé, sur cet appareil seulement.

---

### Edge Cases

- **L'accès expire pendant l'usage** : une photo déjà choisie et pas encore envoyée n'est pas perdue ; après la
  saisie du code, l'utilisateur reprend où il en était.
- **Pas de réseau** à la saisie du code : l'écran parle du réseau, pas d'un code faux.
- **Plusieurs onglets** : se déconnecter dans l'un ferme aussi l'accès des autres à leur prochaine demande.
- **Aucun code configuré** en production : l'application ne démarre pas, plutôt que de s'ouvrir à tous.
- **Espace ajouté par le clavier** avant ou après le code : il est ignoré.
- **Navigation privée, ou stockage effacé** : l'appareil redevient inconnu, sans message d'erreur.
- **Envois faits avant la feature** : ils sont toujours là, une fois le code saisi.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tout contenu et toute action de l'application DOIVENT être refusés à un appareil non reconnu : envois,
  photos, vignettes, livres, fiches, analyses et relances. Restent ouverts la page elle-même, l'écran du code et le
  contrôle de bonne santé, qui ne dit rien du contenu.
- **FR-002**: Un refus NE DOIT PAS permettre de savoir si ce qui est demandé existe.
- **FR-003**: Une adresse ajoutée à l'avenir DOIT être protégée d'office ; l'ouvrir DOIT être un choix explicite.
- **FR-004**: Le bon code DOIT faire reconnaître l'appareil. Il le reste tant qu'il sert, et est oublié après 180
  jours sans usage.
- **FR-005**: Le code DOIT être tiré au hasard par un outil du projet, qui en fait au moins 16 caractères et donne
  l'empreinte à configurer : l'application, qui ne connaît que l'empreinte, ne peut pas vérifier sa longueur.
- **FR-006**: Le système DOIT limiter les essais : 5 codes faux par source en 15 minutes, puis refus jusqu'à la fin de
  ces 15 minutes. L'écran DOIT le dire. Un appareil reconnu n'en est jamais gêné.
- **FR-007**: Le code et ce qui prouve qu'un appareil est reconnu NE DOIVENT apparaître ni dans une adresse, ni
  dans les journaux, ni dans le dépôt. Le code NE DOIT PAS être gardé sur l'appareil par l'application.
- **FR-008**: Le système NE DOIT garder ni le code, ni ce qui prouve qu'un appareil est reconnu, sous une forme qui
  permette de les retrouver : seulement une empreinte à sens unique. Qui lirait la base, une sauvegarde ou la
  configuration ne DOIT PAS pouvoir entrer dans l'application.
- **FR-009**: Changer le code DOIT faire oublier tous les appareils.
- **FR-010**: Après un changement de code ou une déconnexion, l'application NE DOIT PLUS afficher une photo ou une
  vignette gardée par le navigateur sans vérifier d'abord que l'appareil est reconnu.
- **FR-011**: L'utilisateur DOIT pouvoir se déconnecter d'un appareil.
- **FR-012**: L'écran du code DOIT accepter le collage et les gestionnaires de mots de passe, et permettre
  d'afficher ce qui est saisi.
- **FR-013**: Code faux, trop d'essais, réseau absent et panne DOIVENT avoir chacun leur message.
- **FR-014**: Une photo choisie et pas encore envoyée DOIT survivre à la saisie du code quand l'accès expire.
- **FR-015**: En production, l'application NE DOIT PAS démarrer sans code. En développement, un code factice suffit.
- **FR-016**: Le contenu DOIT rester rattaché à son propriétaire, comme aujourd'hui, pour que d'autres façons de se
  connecter puissent remplacer le code sans déplacer les données.

### Key Entities

- **Code d'accès**: un seul à la fois, posé par le propriétaire hors de l'application.
- **Appareil reconnu**: un navigateur, avec la date de son dernier usage. Oublié à la déconnexion, au changement de
  code, ou après 180 jours sans usage.
- **Propriétaire**: celui à qui appartient le contenu ; un seul, déjà en place depuis la spec 001.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sans code, 100 % des adresses qui donnent un contenu ou déclenchent une action sont refusées.
- **SC-002**: Sur un appareil utilisé au moins une fois par mois, le code n'est jamais redemandé, sauf s'il a
  changé, si l'utilisateur s'est déconnecté ou si le navigateur a effacé ses données.
- **SC-003**: Avec un gestionnaire de mots de passe, un nouvel appareil est ouvert en moins de 15 secondes.
- **SC-004**: Après un changement de code, plus aucun appareil n'accède au contenu au bout d'une minute.
- **SC-005**: Une recherche du code dans les journaux, les adresses, la base, une sauvegarde et la configuration ne
  trouve rien.
- **SC-006**: Sur un appareil reconnu, aucun écran ne s'ouvre plus lentement qu'avant de façon perceptible (moins de
  100 millisecondes d'écart).

## Assumptions

- **Un seul propriétaire, un seul code.** Le nom de la feature laisse la place à la suite (comptes, connexion par
  un service tiers) ; cette spec ne la décrit pas (parking, « Comptes utilisateurs réels, et suites de
  l'authentification »).
- **Le code se pose et se change hors de l'application**, comme les autres secrets du projet. Pas d'écran « code
  oublié » : le propriétaire en pose un nouveau.
- **Cette spec remplace l'accès ouvert** décidé dans la spec 002 (FR-012) : le risque y était jugé acceptable pour des
  photos d'étagères, il ne l'est plus pour une bibliothèque et des envies.
- **Elle est livrée avant la spec 006**, qui apporte les premières données personnelles.
- **Les photos sont aujourd'hui gardées un an par le navigateur** (spec 002) : FR-010 oblige à revoir cette règle.
- **À étudier au plan** : la page et le reste de l'application n'ont pas la même adresse, et les photos sont chargées
  directement par le navigateur ; la façon de reconnaître un appareil doit marcher dans ces deux cas, sur Safari et
  Chrome. Le choix est transverse et touche la sécurité : il passe par un ADR.
- **Hors scope** : plusieurs utilisateurs, partage d'un envoi, liste des appareils reconnus, second facteur.
