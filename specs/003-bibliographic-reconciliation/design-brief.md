# Design Brief : statuts de réconciliation et levée d'une ambiguïté

> Brief issu de `/impeccable shape apps/web` (skill épinglé `skill-v4.8.0`), confirmé par l'auteur
> le 2026-12-20. Il cadre les écrans de la [spec 003](spec.md) (US1, US2, US4, FR-009 à FR-011,
> FR-014, FR-022 à FR-024) et complète [research §11](research.md), qui a tranché l'architecture :
> une slice `reconciliation` composée par le shell dans l'écran d'envoi et dans le détail d'un
> envoi. Le contexte produit est dans [`apps/web/PRODUCT.md`](../../apps/web/PRODUCT.md), le système
> visuel dans [`apps/web/DESIGN.md`](../../apps/web/DESIGN.md) ; la
> [note 0002](../../docs/decisions/0002-grandes-lignes-du-design-system.md) reste l'autorité sur les
> tokens. Ce brief ne crée ni token ni couleur.

## 1. Public et mode

- **Qui** : l'auteur, en ressourcerie, téléphone à la main, debout, souvent d'une seule main ; puis
  chez lui, dans le détail d'un envoi, la photo au-dessus de la liste.
- **Mode : Operate.** La réussite, c'est une tâche menée vite : savoir à quelles lignes se fier, et
  départager les livres ambigus. La marque tient dans la précision du détail, pas dans l'expression.

## 2. Résultat attendu

- D'un coup d'œil sur 360 px, l'utilisateur distingue les quatre statuts sans défilement
  horizontal (SC-006), et repère les livres **ambigus**, les seuls qui attendent une action de sa part.
- Une forme de référence s'affiche avec sa source, et une lecture ne prend jamais l'allure d'un fait
  (principe 2 de PRODUCT.md) : seul « Confirmé » vient du catalogue.
- Lever une ambiguïté est **définitif** (une seule décision par livre, 409 `BOOK_NOT_AMBIGUOUS`
  sinon) : l'interaction protège d'un toucher malheureux.

## 3. Direction retenue

Le monde visuel est établi (DESIGN.md, « La fiche de catalogue ») : ce brief le prolonge sans le
changer. Trois choix confirmés par l'auteur :

1. **Statut = mot + icône, en neutre.** Chaque statut s'écrit en toutes lettres, précédé d'une
   icône de silhouette distincte, en encre ou en gris de marge. Aucune couleur nouvelle : les
   couleurs `confidence-*` restent réservées à la confiance de lecture, ce qui évite qu'on confonde
   les deux mesures (ADR 0014, FR-021), et la note 0002 ne change pas. La hiérarchie passe par la
   graisse et la place, pas par la couleur : le statut d'un livre ambigu est en encre, graisse 500 ;
   les autres en gris de marge, graisse normale.
2. **Ordre de l'étagère, avec une ligne de synthèse en tête.** La liste garde l'ordre des tranches
   (FR-011, position stable), et une ligne au-dessus la résume une fois la vérification terminée
   (« 18 confirmés · 2 ambigus · 3 inconnus du catalogue »). La synthèse ne cite que les statuts
   présents, avec les mêmes mots que les lignes, au pluriel i18next.
3. **Ambiguïté : dépliage dans la ligne, puis « Valider ».** La ligne ambiguë porte un bouton
   « Choisir l'œuvre » qui déplie, sur place, un choix unique entre les candidats (cinq au plus,
   `data-model.md`) et « Aucun ne correspond », puis un bouton « Valider ». On choisit, puis on
   valide : un toucher malheureux ne décide rien.

Icônes (lucide-react, déjà dépendance de `libs/shared/ui`), décoratives (`aria-hidden`) puisque le
mot est écrit :

| Statut | Mot affiché | Icône |
|---|---|---|
| confirmé | « Confirmé » | `CircleCheck` |
| confirmé sans auteur lu | « Confirmé sur le titre seul » (FR-022) | `CircleCheck` |
| ambigu | « Ambigu » | `CircleHelp` |
| non trouvé | « Inconnu du catalogue » (FR-009) | `SearchX` |
| non vérifié | « Non vérifié » | `CircleDashed` |

Les mots exacts passent par les catalogues fr/en ; ce tableau fixe les notions, et un mot pour
chacune, repris par la synthèse.

## 4. Périmètre et limites

- **Cible** : la liste réconciliée de la slice `reconciliation`, montée par le shell à la place de
  `ScanResult` (écran d'envoi) et de `DetectedBooksList` (détail d'un envoi). Même composant, même
  rendu dans les deux hôtes.
- **Intact** : le reste des deux écrans (sélecteur, aperçu, « Analyser la photo », photo du détail,
  relance d'analyse de la spec 002), le résumé d'une entrée dans la liste de l'historique (il compte
  toujours les livres, sans statuts), le message « aucun livre détecté ».
- **Hors champ, à ne pas faire** : afficher le score de réconciliation, la confiance de lecture, un
  pourcentage, une jauge ou des étoiles (FR-018, DESIGN.md) ; une couleur par statut ; masquer,
  replier ou reléguer les livres inconnus du catalogue (FR-011) ; **pré-sélectionner un candidat**,
  même le plus vraisemblable (FR-010 : le système ne lève jamais une ambiguïté de lui-même) ; trier,
  filtrer ou regrouper par statut ; ressaisir un titre ou un auteur (hors scope) ; une feuille ou
  une boîte de dialogue pour les candidats.

## 5. États et volumes

**Volumes réalistes** : 1 à 40 livres par photo ; titres de 2 à 120 caractères, parfois une série
et un tome ; zéro, un ou plusieurs auteurs ; 0 à 5 livres ambigus par photo, 1 à 5 candidats chacun (un seul
quand le rapprochement est partiel) ;
de zéro à tous les livres non vérifiés.

| État | Ce que voit l'utilisateur |
|---|---|
| Vérification en cours | La liste s'affiche dès la reconnaissance, titres et auteurs **tels que lus**, sans statut. Au-dessus, **un seul** `<output>` avec le `Spinner` : « Vérification auprès du catalogue de la BnF… ». Pas d'indicateur par ligne : trente spinners seraient du bruit. |
| Vérification terminée | Chaque ligne reçoit son statut ; le même `<output>` remplace la phrase d'attente par la synthèse, que les lecteurs d'écran entendent une fois. |
| Confirmé | Forme de référence : titre en Literata, puis les auteurs de la notice, tels que le catalogue les écrit et séparés par « ; ». Si la lecture diffère, par le titre ou par un auteur, une ligne secondaire « Lu sur la tranche : … », toujours visible (FR-009) ; l'ordre du nom, la casse, les accents, un prénom abrégé ou omis ne sont pas une différence. |
| Confirmé sur le titre seul | Comme confirmé, avec ce mot comme statut. |
| Ambigu | Le titre et l'auteur lus, le statut « Ambigu », le bouton « Choisir l'œuvre » (contour, pleine largeur, 44 px, `aria-expanded`). |
| Ambigu déplié | Un groupe de choix unique, légendé (« Quelle œuvre est sur l'étagère ? ») : candidats classés du plus au moins vraisemblable, sans rang ni score affiché, chacun « titre en Literata — auteurs » sur toute la largeur de la ligne ; puis, séparé, « Aucun ne correspond » ; puis « Valider », désactivé tant que rien n'est choisi. |
| Décision en cours | « Valider » montre qu'il travaille et refuse un second toucher ; le choix reste affiché. |
| Décision enregistrée | La ligne se replie sur son nouveau statut (« Confirmé » avec la notice choisie, ou « Inconnu du catalogue ») ; le focus revient sur la ligne ; la synthèse se met à jour. |
| Décision refusée | Un `Alert` dans la ligne, sous le choix, qui reste sélectionné, et « Valider » de nouveau disponible ; le message dit que la décision **n'a pas été enregistrée** : réseau coupé (`offline`, vérifier la connexion) ; limite de requêtes (`rate_limited`, message de la spec 002, réessayer un peu plus tard) ; toute autre réponse — 5xx, 400, 404 (`unexpected`, réessayer dans quelques instants). Seul le 409 (`conflict`) fait autrement : « Ce livre a déjà été tranché », et la ligne se recharge sur son statut conservé. |
| Non vérifié (un ou plusieurs) | Ligne avec le statut « Non vérifié », titre et auteur tels que lus. Sous la synthèse, une phrase qui dit que le catalogue n'a pas répondu, distincte de « inconnu du catalogue » et d'un échec de l'analyse (FR-008), et **un** bouton « Relancer la vérification » (contour, pleine largeur). Absent quand aucun livre n'est non vérifié (US4, scénario 2). |
| Relance en cours | Le bouton est occupé ; la liste reste à l'écran, avec ses statuts (« un rafraîchissement garde le contenu »). |
| Échec de l'appel (réseau, 5xx) | Comme si tous les livres étaient non vérifiés, sauf ceux dont l'état conservé vient d'être lu : leur statut reste. La liste reste, avec la relance (research §11). Limite de requêtes : message de la spec 002, rien n'est perdu. |
| Détail d'un envoi jamais réconcilié | La vérification se lance à l'ouverture (FR-024) : même état « en cours ». |

## 6. Interaction et mise en page

- **Une liste ordonnée** (`<ol role="list">`, sans puces : l'ordre de l'étagère est le sens), lignes
  séparées par le filet, sans carte par livre. Chaque ligne empile : titre et auteurs, puis le
  statut (icône et mot), puis la lecture d'origine s'il y a lieu, puis, pour un ambigu, le bouton
  et son dépliage.
- **Une seule action primaire par écran** (règle de la seule voix) : sur l'écran d'envoi, elle
  reste « Analyser la photo ». « Choisir l'œuvre », « Valider » et « Relancer la vérification » sont
  en contour.
- **Synthèse et relance en tête de liste.** Sous la liste, seule la mention « Source : catalogue
  général de la BnF », en texte secondaire, dès qu'une forme de référence ou un candidat s'affiche
  (FR-023).
- **Plusieurs ambiguïtés** se déplient indépendamment ; la décision de l'une ne replie pas les
  autres.
- **Chez soi**, la photo est au-dessus de la liste du détail : rien n'est figé, le pouce remonte la
  voir. Pas de vue côte à côte.
- **Pas de mouvement nécessaire** : le dépliage s'ouvre sans animation, ou avec une transition
  courte coupée sous `motion-reduce`.
- 360 px d'abord, colonne de 42 rem au plus, inchangée au-delà ; un titre long revient à la ligne
  (`wrap-anywhere`), toute boîte qui peut grandir en `min-h-*` ; texte agrandi à 200 % sans perte.

## 7. Contraintes et décisions à ne pas inventer

- **Composants** : `BookTitle`, `Button`, `Alert`, `Spinner` existent dans `libs/shared/ui`. Deux
  manquent et y entrent par une spec de contrat écrite d'abord (rôle, nom accessible, 44 px,
  `motion-reduce`) : une **étiquette de statut** (emplacement d'icône + texte, sans chaîne en dur)
  et un **groupe de choix unique** (le `RadioGroup` de shadcn/ui, sur Radix, que seule
  `libs/shared/ui` importe — ADR 0012). Le dépliage se fait par un `<button aria-expanded>` natif,
  sans composant Radix de plus.
- **Textes** : tout dans `features/reconciliation/i18n/{fr,en}.json`, typographie française, pluriels
  CLDR pour la synthèse ; un échec se traduit par une table explicite sur son `kind`.
- **Accessibilité** : WCAG 2.2 AA en clair et en sombre ; la couleur n'est jamais seule (elle n'est
  même pas utilisée) ; l'attente dans un `<output>`, jamais `role="alert"` ; l'erreur de décision
  dans l'`Alert` de la ligne ; chaque option du choix est une cible de 44 px.
- **Ouvert, à ne pas trancher en codant** : le libellé exact de la phrase « le catalogue n'a pas
  répondu » ([dette](../../docs/tech-debt/libelle-catalogue-sans-reponse.md)) et de la légende du
  choix (passe `/impeccable clarify` sur les catalogues) ; l'endroit
  où se place le focus si la ligne décidée sort de l'écran (à vérifier à l'audit).
