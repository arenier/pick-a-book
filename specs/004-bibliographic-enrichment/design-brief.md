# Design Brief : la fiche d'un livre confirmé

> Brief issu de `/impeccable shape` (skill épinglé `skill-v4.8.0`), pour la
> [spec 004](spec.md) (US1 à US4). Les trois choix du § 3 ont été confirmés par l'auteur le
> 2026-12-24 ; **le reste attend sa confirmation**. Il prolonge le
> [brief de la spec 003](../003-bibliographic-reconciliation/design-brief.md), dont il garde la
> liste, les statuts et les mots. Contexte produit : [`PRODUCT.md`](../../apps/web/PRODUCT.md) ;
> système visuel : [`DESIGN.md`](../../apps/web/DESIGN.md) ; autorité sur les tokens :
> [note 0002](../../docs/decisions/0002-grandes-lignes-du-design-system.md). Aucun token ni couleur
> n'est créé.

## 1. Public et mode

- **Qui** : l'auteur, debout devant l'étagère, téléphone dans une main ; plus tard chez lui, dans le
  détail d'un envoi.
- **Mode : Operate.** Un livre l'intrigue, il veut savoir en quelques secondes s'il le prend, puis
  reprendre la liste là où il l'avait laissée.

## 2. Résultat attendu

- En un toucher, il sait **de quoi parle le livre**.
- Il ne prend jamais le prix, le format ou le nombre de pages affichés pour ceux du livre qu'il a en
  main (FR-004).
- Il voit d'où vient chaque information : la BnF, ou Google Books.

## 3. Direction retenue

Le monde visuel est « La fiche de catalogue » (DESIGN.md) : c'est ici que le nom prend son sens. La
fiche est une notice à plat, qui se lit de haut en bas, sans carte, ombre ni onglet.

1. **Dépliée dans la liste**, sous la ligne du livre, comme les candidats d'un livre ambigu. Pas
   d'écran à part, de feuille ni de boîte de dialogue.
2. **Genre et résumé d'abord**, l'édition ensuite.
3. **L'attente de Google Books tient en une ligne discrète**, à la place du futur bloc ; elle
   disparaît sans message si rien ne vient.

### Ordre de la fiche

| # | Contenu | Présentation |
|---|---|---|
| 1 | Genre, langue, et pour une traduction la langue et le titre d'origine | Une ligne de texte courant ; le titre d'origine en Literata, c'est un titre de livre |
| 2 | Couverture et résumé de la BnF, quand ils existent | La couverture, petite, à côté du début du résumé ; seule si le résumé manque |
| 3 | Bloc Google Books, seulement s'il manque un résumé ou une couverture | Séparé par un filet au-dessus et en dessous : le contenu, puis le logo exigé et le lien « Voir sur Google Books » |
| 4 | « Édition de référence », puis la phrase qui dit que celle de l'étagère peut différer | Un petit intitulé (500), la phrase en gris de marge, **avant** les valeurs |
| 5 | Éditeur et année, pages et format, collection et numéro, prix neuf à la parution, ISBN | Une liste de paires libellé et valeur, alignées ; une paire absente ne laisse aucun vide |
| 6 | Source : lien vers la notice de la BnF, date de consultation | Texte secondaire, en dernier |

**Le point fort** est le résumé : seul texte long de la fiche, à la taille du texte courant, sur toute
la largeur. Tout le reste est court.

## 4. Périmètre et limites

- **Cible** : la ligne d'un livre confirmé dans la slice `reconciliation`, donc l'écran de résultat et
  le détail d'un envoi, avec le même composant.
- **Intact** : l'ordre de la liste, la synthèse, les statuts, la ligne « Lu sur la tranche », les
  livres ambigus, inconnus ou non vérifiés, la mention de source sous la liste.
- **À ne pas faire** :
  - une information de la fiche remontée dans la liste (choix de l'auteur) ;
  - une allure de librairie : prix mis en avant, étoiles, bouton d'achat, grande couverture ;
  - un emplacement vide ou une silhouette quand il n'y a pas de couverture ;
  - des données BnF et Google mélangées dans une même liste ;
  - le code brut d'un genre ;
  - un résumé coupé, réécrit ou traduit, y compris par un « Lire la suite ».

## 5. États et volumes

**Volumes réalistes** : 1 à 40 livres par photo, le plus souvent confirmés ; résumé absent (4 fois
sur 5 à la BnF), ou de 100 à 2 000 caractères ; 2 à 8 paires dans l'édition ; éditeur et collection
jusqu'à 60 caractères.

| État | Ce que voit l'utilisateur |
|---|---|
| Fermée | La ligne telle qu'aujourd'hui, avec un chevron à droite. |
| Ouverte, notice complète | La fiche entière, aussitôt. |
| Ouverte, notice à compléter | Ce qui est connu, et à la place de l'édition une ligne d'attente (« Consultation de la notice… »). |
| Notice restée incomplète | Ce qui est connu, puis une phrase : la BnF n'a pas répondu, les détails manquants seront redemandés à la prochaine ouverture. Ni alerte rouge, ni bouton : le livre reste confirmé. |
| Google Books cherche | « Recherche d'un résumé… » ou « Recherche d'une couverture… », selon ce qui manque. |
| Google Books a trouvé | Le bloc remplace la ligne d'attente, avec le seul élément manquant. |
| Google Books n'a rien, tarde ou échoue | La ligne disparaît. Aucun message (FR-015). |
| Couverture qui ne se charge pas | La fiche se recompose sans elle. |
| Notice très pauvre | Genre et édition réduits à ce qui existe. Si rien n'est connu au-delà du titre, une phrase le dit, avec le lien vers la notice. |
| Fiche hors ligne | La fiche ne peut pas s'ouvrir : un `Alert` dans la ligne, avec « Réessayer ». La liste reste entière. |

## 6. Interaction et mise en page

- **La ligne est le bouton.** Pour un livre confirmé, le titre, les auteurs et le statut forment un
  seul bouton (`aria-expanded`, 44 px au moins) avec un chevron. Un bouton « Voir la fiche » répété sur
  trente lignes allongerait la liste et donnerait trente fois le même nom à un lecteur d'écran.
  « Lu sur la tranche » reste hors du bouton.
- **Plusieurs fiches ouvertes à la fois**, comme les ambiguïtés : en fermer une d'office ferait sauter
  la liste sous le pouce.
- **Refermer** se fait par la même ligne. Après une fiche longue, un bouton fantôme « Refermer » en bas
  évite de remonter ; il rend le focus à la ligne, qui revient à l'écran.
- **Rouvrir une fiche** affiche la BnF aussitôt et redemande Google Books (FR-011).
- **L'arrivée du bloc Google pousse l'édition vers le bas** : c'est accepté, la ligne d'attente
  prévient. Si l'utilisateur a déjà défilé plus bas, ce qu'il lit ne doit pas bouger.
- **Attentes annoncées poliment** (`<output>`), une par fiche au plus ; l'arrivée du résumé n'est pas
  lue en entier d'office.
- **Pas d'animation nécessaire** : ouverture immédiate, ou transition courte coupée sous
  `motion-reduce`.
- 360 px d'abord ; au-delà, même structure dans la colonne de 42 rem. À 200 % de taille de texte, la
  couverture passe au-dessus du résumé et les paires s'empilent.

## 7. Contraintes et décisions à ne pas inventer

- **Composants** : `BookTitle`, `StatusLabel`, `Button`, `Alert`, `Spinner`, `FallbackImage` existent
  dans `libs/shared/ui`. Il manque une liste de paires libellé et valeur (`<dl>`), qui y entre par une
  spec de contrat écrite d'abord. Le dépliage est un `<button aria-expanded>` natif.
- **Une seule action primaire** : aucune dans la fiche. Le lien Google est bien visible, comme ses
  conditions l'exigent, mais reste un lien.
- **Logo de Google** : le fichier officiel, non modifié, lisible en clair et en sombre, servi par
  l'application. C'est la seule marque et la seule couleur étrangères de l'écran, imposées.
- **Textes** : `features/reconciliation/i18n/{fr,en}.json`, vouvoiement, typographie française. Les
  résumés s'affichent dans leur langue, annoncée aux lecteurs d'écran quand elle est connue.
- **Accessibilité** : WCAG 2.2 AA en clair et en sombre ; la couverture est décorative, le titre est
  déjà écrit.
- **Ouvert, à ne pas trancher en codant** :
  - la phrase exacte sur l'édition de référence et celle du prix (passe `/impeccable clarify`) ;
  - la version du logo Google autorisée en mode sombre ;
  - si la couverture Google peut être chargée directement par le téléphone, ce qui montre à Google
    l'adresse de l'utilisateur (spec, « À vérifier au plan ») ;
  - la tenue du défilement quand le bloc arrive, à vérifier sur un iPhone.
