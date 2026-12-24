---
name: pick-a-book
description: Prenez une étagère en photo pour voir les livres qu’elle contient.
colors:
  foreground: "oklch(0.145 0 0)"
  background: "oklch(1 0 0)"
  card: "oklch(1 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-foreground: "oklch(0.985 0 0)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.52 0 0)"
  border: "oklch(0.922 0 0)"
  input: "oklch(0.64 0 0)"
  ring: "oklch(0.6 0 0)"
  destructive: "oklch(0.5 0.22 27.325)"
  confidence-high: "oklch(0.42 0.11 150)"
  confidence-high-soft: "oklch(0.96 0.04 150)"
  confidence-medium: "oklch(0.46 0.095 65)"
  confidence-medium-soft: "oklch(0.965 0.035 85)"
  confidence-low: "oklch(0.5 0.17 27)"
  confidence-low-soft: "oklch(0.965 0.015 25)"
  foreground-dark: "oklch(0.985 0 0)"
  background-dark: "oklch(0.145 0 0)"
  card-dark: "oklch(0.205 0 0)"
  primary-dark: "oklch(0.922 0 0)"
  primary-foreground-dark: "oklch(0.205 0 0)"
  muted-dark: "oklch(0.269 0 0)"
  muted-foreground-dark: "oklch(0.708 0 0)"
  border-dark: "oklch(1 0 0 / 10%)"
  input-dark: "oklch(0.52 0 0)"
  ring-dark: "oklch(0.556 0 0)"
  destructive-dark: "oklch(0.704 0.191 22.216)"
  confidence-high-dark: "oklch(0.85 0.12 150)"
  confidence-high-soft-dark: "oklch(0.3 0.06 150)"
  confidence-medium-dark: "oklch(0.87 0.12 85)"
  confidence-medium-soft-dark: "oklch(0.32 0.06 80)"
  confidence-low-dark: "oklch(0.82 0.1 25)"
  confidence-low-soft-dark: "oklch(0.3 0.08 25)"
typography:
  headline:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.5
  book-title:
    fontFamily: "Literata, ui-serif, Georgia, serif"
    fontWeight: 600
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "44px"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "44px"
  input:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "44px"
  alert-destructive:
    backgroundColor: "{colors.card}"
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  history-entry:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "12px"
  book-row:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    padding: "12px 0"
  status-label:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body}"
  status-label-attention:
    textColor: "{colors.foreground}"
    typography: "{typography.title}"
  google-books-block:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    padding: "16px 0"
---

# Design System: pick-a-book

> Ce fichier **décrit** le système visuel tel qu'il est livré dans `libs/shared/ui` ; il ne le
> décide pas. Les tokens, la typographie et le mode sombre se décident dans la
> [note 0002](../../docs/decisions/0002-grandes-lignes-du-design-system.md), avec leurs mesures de
> contraste. Un token change d'abord là et dans `libs/shared/ui/src/styles/globals.css`, puis
> `/impeccable document` régénère ce fichier et son sidecar `.impeccable/design.json` dans la même
> PR ([note 0004](../../docs/decisions/0004-impeccable-dans-le-flux-de-conception.md)). Les
> intitulés de section suivent le format DESIGN.md, que l'outillage lit ; le contenu est en
> français. Ce fichier ne se réécrit pas sans l'accord de l'auteur.

## Overview

**Creative North Star: "La fiche de catalogue"**

pick-a-book a la rigueur d'une fiche de bibliothèque. Chaque information est à sa place, dit d'où
elle vient, et la notice fait foi : ce qui a été lu sur une tranche ne prend jamais l'allure d'une
référence vérifiée. Le ton est **précis, fiable, factuel**. L'interface inspire confiance par
l'exactitude, pas par le style.

Le système est neutre et plat. Encre presque noire sur papier blanc (et l'inverse quand le
téléphone passe en sombre), des bordures fines pour séparer, aucune ombre qui porte un sens. La
seule voix typographique distincte est celle des **titres de livres**, en Literata : tout le reste
est en police système, pour que le titre ressorte sur un écran parcouru debout, d'une main, sous
un néon ou dans un coin sombre. La densité est celle d'une liste à lire vite : une colonne, des
lignes qui respirent, des cibles larges.

Références écartées, confirmées par l'auteur : l'allure de **librairie en ligne** (bandeaux promo,
étoiles, prix barrés, carrousels de couvertures), le **vintage papier jauni** (fonds crème,
textures, ornements de bouquinerie) et le **tableau de bord tech** (jauges, pourcentages, scores et
graphiques mis en avant).

**Key Characteristics:**

- Palette neutre, sans couleur d'accent ; seules couleurs fonctionnelles : l'erreur et trois
  niveaux de confiance.
- Literata 600 pour les titres de livres, et pour rien d'autre.
- Plat : la profondeur vient des bordures et des fonds tonals, pas des ombres.
- Une colonne centrée, pensée d'abord pour un téléphone de 360 px.
- Cibles tactiles de 44 px, actions principales en pleine largeur.
- Mode sombre qui suit le système, sans sélecteur ni JavaScript.

## Colors

Une palette d'encre et de papier, entièrement neutre, où la couleur n'apparaît que pour dire
quelque chose de vrai sur un livre ou un échec.

Toutes les valeurs sont en `oklch`, la forme canonique de la feuille de `libs/shared/ui`. Chaque
couleur existe en clair et en sombre (clé suffixée `-dark` dans l'en-tête) ; le thème suit
`prefers-color-scheme`.

### Primary

- **Encre de catalogue** (`primary`) : le fond de l'unique action primaire d'un écran (« Analyser
  la photo »). Quasi noire en clair, quasi blanche en sombre. Aucun accent n'est choisi : le jour
  où il le sera, il ira ici et nulle part ailleurs.

### Tertiary

- **Rouge de rature** (`destructive`) : le texte d'une alerte d'échec et l'issue « Analyse en
  échec » dans l'historique. Toujours accompagné d'un texte qui dit l'échec.
- **Confiance élevée, moyenne, faible** (`confidence-high`, `confidence-medium`,
  `confidence-low`, avec leurs fonds doux `-soft`) : vert, ambre et rouge atténués, réservés au
  badge de confiance d'un livre détecté. Déclarés et mesurés, **mais affichés nulle part** : la
  confiance de lecture reste masquée, par décision (spec 001, FR-018).

### Neutral

- **Encre** (`foreground`) : le texte courant et les titres.
- **Papier** (`background`, `card`) : le fond de page et des cartes ; en sombre, la carte se détache
  d'un cran plus clair que la page.
- **Gris de marge** (`muted`, `muted-foreground`) : le fond des emplacements vides (vignette
  indisponible) et le texte secondaire (date d'envoi, accroche sous le titre de l'application,
  statut d'un livre, intitulés et source d'une fiche).
- **Filet** (`border`) : la bordure décorative des cartes, et le trait entre deux livres ou autour
  du bloc Google Books ; aucun sens ne repose sur elle.
- **Trait de champ** (`input`) : la bordure d'un champ, assez contrastée (3:1) pour qu'on le voie.
- **Anneau de focus** (`ring`) : l'anneau de 3 px du focus clavier, à 50 % d'opacité.

### Named Rules

**La règle de la seule voix.** Une seule action primaire par écran, en encre de catalogue ; les
autres sont en contour ou fantôme.

**La règle du mot écrit.** Une couleur redouble toujours un texte, elle ne le remplace jamais :
un niveau de confiance s'écrit en toutes lettres (« Confiance élevée »), un échec se dit. Le statut
d'un livre n'a même pas de couleur : un mot, une icône, et l'encre pour celui qui demande un choix.

**La règle des deux thèmes.** Toute couleur se vérifie en clair et en sombre ; une valeur qui
échoue à WCAG 2.2 AA dans l'un des deux est corrigée dans la note 0002 avant d'être utilisée.

## Typography

**Display Font:** aucune : l'application n'a pas de titre d'affiche.
**Body Font:** police système (`system-ui` : San Francisco sur iOS, Roboto sur Android)
**Book Font:** Literata 600 (repli `ui-serif, Georgia, serif`), auto-hébergée

**Character:** une police système neutre et sans poids réseau pour tout ce qui est interface, et
une serif dessinée pour la lecture de livres à l'écran pour la seule chose qui compte, le titre.
Le contraste entre les deux suffit à hiérarchiser la liste.

### Hierarchy

- **Headline** (700, 1,875 rem, interligne serré, approche −0,025 em) : le nom de l'application en
  tête du cadre, l'unique `<h1>`.
- **Title** (500, 1 rem, interligne 1,5) : l'intertitre d'une fiche (« Édition de référence »), le
  décompte en tête de la liste et le statut d'un livre ambigu.
- **Book title** (Literata 600, taille du texte qui l'entoure) : le titre d'un livre, lu sur la
  tranche ou donné par la BnF, et son titre d'origine, en ligne dans sa phrase (« *La Peste* —
  Albert Camus »).
- **Body** (400, 1 rem, interligne 1,5) : le texte courant, les listes de livres, les messages.
  Un champ de saisie garde 16 px sur mobile, sans quoi Safari iOS zoome à la mise au point.
- **Label** (500, 0,875 rem) : les boutons, les dates, les textes secondaires. Jamais moins de
  14 px pour un texte qu'on doit lire.

### Named Rules

**La règle de la notice.** Literata est réservée aux titres de livres. Un intitulé d'écran, un
bouton ou un message en serif brouillerait le seul repère typographique de la liste.

**La règle des 14 px.** Aucun texte à lire sous 14 px ; un composant copié qui descend plus bas
(le `Badge` de shadcn/ui, à 12 px) remonte à 14 px à l'import.

## Layout

Une seule colonne centrée, d'au plus 42 rem de large, avec une gouttière de 16 px et 32 px d'air
en haut et en bas. Le cadre empile, dans cet ordre : le nom de l'application, son accroche, un
lien de navigation en pleine largeur, puis l'écran courant. Les éléments se suivent à 16 px
d'écart ; à l'intérieur d'un groupe, 12 px, puis 8 et 4 px pour les détails.

Le rythme suit l'échelle de Tailwind au pas de 4 px, sans valeur arbitraire. La mise en page est
pensée pour 360 px de large et ne change pas de structure sur un écran plus grand : la colonne
reste étroite, comme une fiche. Une photo affichée est bornée en hauteur (la moitié de l'écran à
l'aperçu, 70 % au détail d'un envoi) pour que ce qui la suit reste à portée du pouce.

## Elevation & Depth

Le système est plat. Les surfaces ne s'élèvent pas : une carte se distingue de la page par un
filet et, en sombre, par un fond d'un cran plus clair. Une ombre très légère (`shadow-xs` de
Tailwind) souligne seulement le bouton en contour et le champ de saisie, sans porter de sens.
Le survol éclaircit le fond (`accent`) ; le focus clavier pose un anneau de 3 px.

### Named Rules

**La règle de la fiche à plat.** Pas d'ombre portée pour hiérarchiser : une information plus
importante l'est par sa place, sa graisse ou son texte, jamais par son élévation.

## Shapes

Des coins doucement arrondis, dérivés d'un rayon unique de 10 px : 8 px pour les boutons et les
champs, 10 px pour les cartes et les alertes, 6 px pour les vignettes. Aucune forme décorative, ni
pastille, ni silhouette propre. Les photos d'étagères sont recadrées au format 3:2 dans l'historique
et affichées en entier, sans recadrage, à l'aperçu et au détail. Deux autres images existent, toutes
deux dans le bloc Google Books : la couverture d'un livre et le logo de Google.

## Components

### Buttons

Des boutons nets et sans effet, qui disent l'action en un ou deux mots.

- **Shape :** coins arrondis de 8 px, hauteur de 44 px (48 px en grande taille).
- **Primary :** fond encre de catalogue, texte papier, label 500 à 14 px ; un seul par écran,
  souvent en pleine largeur.
- **Hover / Focus :** le fond passe à 90 % au survol ; le focus clavier pose l'anneau de 3 px.
  Les transitions s'arrêtent sous `prefers-reduced-motion`.
- **Outline :** filet et fond papier, pour les actions secondaires et la navigation (un lien
  `<a>` qui prend l'allure d'un bouton reste un lien).
- **Ghost :** sans fond ni filet, pour une action de troisième rang : « Refermer » au bas d'une
  fiche, et le lien de retour à l'historique en tête d'un envoi.
- **Secondary, link, destructive :** déclarés, pas encore employés.

### Inputs / Fields

- **Style :** trait de champ contrasté, fond transparent, coins de 8 px, 44 px de haut, texte à
  16 px.
- **Focus :** l'anneau de 3 px et une bordure qui prend la couleur de l'anneau.
- **Error / Disabled :** bordure rouge de rature quand le champ est invalide ; opacité réduite et
  curseur interdit quand il est désactivé.
- **Sélecteur de photo :** un champ fichier sous une étiquette visible en gras ; il laisse au
  téléphone le choix entre appareil photo et galerie.

### Cards / Containers

- **Corner Style :** 10 px.
- **Background :** papier ; en sombre, un cran plus clair que la page.
- **Shadow Strategy :** aucune (voir Elevation & Depth).
- **Border :** filet.
- **Internal Padding :** 12 px.
- **Entrée d'historique :** la carte entière est le lien vers le détail. À gauche, une vignette
  3:2 de 96 px de large ; à droite, la date en texte secondaire puis l'issue de l'analyse en 500
  (en rouge de rature pour un échec, en gris pour une analyse non lancée, toujours écrite).

### Alerts

- **Style :** carte à filet, coins de 10 px, 12 × 16 px de marge intérieure, texte à 14 px.
- **Destructive :** titre et explication en rouge de rature, **à pleine opacité** ; une alerte
  donne toujours une issue (« Réessayer », ou l'étape qui débloque).

### Waiting

- **Spinner :** une icône qui tourne, à 16 px, purement décorative ; elle s'arrête sous
  `prefers-reduced-motion`. Elle accompagne toujours une phrase qui dit ce qu'on attend, jamais
  seule.
- **Attente d'un complément :** une seule ligne en texte secondaire à 14 px, qui s'efface sans un mot
  si rien ne vient (« Recherche d'un résumé… »).

### Status label

Le statut d'un livre, dit en mots après une icône de 16 px à la silhouette propre à chaque statut.

- **Quiet :** gris de marge, pour ce qui ne demande rien (« Confirmé », « Confirmé sur le
  titre seul », « Inconnu du catalogue », « Non vérifié »).
- **Attention :** encre et graisse 500, pour le seul statut qui attend un choix, l'ambigu.
- **Jamais de couleur**, et l'icône reste décorative : le mot dit tout.

### Book row

Une ligne par livre, dans l'ordre de l'étagère, séparée de la suivante par un filet ; 12 px d'air en
haut et en bas, sans carte.

- **Livre confirmé :** la forme de la BnF d'abord, puis le statut. Ce qui a été lu sur la tranche
  vient dessous, en texte secondaire, seulement s'il diffère. La ligne entière est le bouton qui
  déplie la fiche, avec un chevron de 20 px qui se retourne.
- **Autre livre :** la lecture et son statut, sans rien à ouvrir.

### Navigation

- **Style :** un seul lien en pleine largeur, à l'allure d'un bouton en contour, sous l'accroche :
  « Historique » depuis l'écran d'envoi, « Nouvelle photo » depuis partout ailleurs.

### Book title (signature)

Le titre d'un livre, en Literata 600, en ligne dans sa phrase et suivi de l'auteur quand la
tranche ou la BnF le donne. C'est la seule marque typographique propre au produit : la liste des
livres se lit par ses titres.

### Book card (signature)

La fiche d'un livre confirmé se déplie sous sa ligne, sans cadre ni changement de page. Ses parties
se suivent à 16 px : l'œuvre (genre, langue, titre d'origine) et son résumé, puis l'édition de
référence, puis la source.

- **Ce que la notice ne dit pas ne laisse aucune trace :** ni ligne vide, ni « inconnu ».
- **Édition de référence :** son avertissement, en texte secondaire, précède toujours ses valeurs, car
  le livre de l'étagère peut être d'une autre édition.
- **Liste de valeurs :** l'intitulé en gris de marge sur 8 rem, la valeur à côté ; elle passe dessous
  quand le texte est agrandi, sans point de rupture.
- **Prix :** tel qu'imprimé, francs compris, dans le texte courant ; jamais mis en avant.
- **Source :** en texte secondaire à 14 px, avec un lien souligné vers la notice, haut de 44 px.

### Google Books block

Le résumé de Google Books, quand la BnF n'en a pas, est tenu à part entre deux filets.

- **Couverture :** 5 rem de large, coins de 6 px, à gauche du début du résumé ; au-dessus quand le
  texte est agrandi, absente si elle ne se charge pas.
- **Logo :** le fichier de Google sans modification (62 × 30 px), sur un fond blanc même en sombre,
  car ses lettres grises ne se lisent pas sur l'encre. C'est le seul blanc fixe à l'écran.
- **Lien :** souligné, haut de 44 px, vers la page du livre chez Google.

## Do's and Don'ts

### Do:

- **Do** composer chaque écran avec les composants de `libs/shared/ui` et les classes Tailwind
  des tokens, jamais une valeur en dur.
- **Do** garder une seule action primaire par écran, en pleine largeur quand c'est l'action
  principale.
- **Do** donner 44 px à toute cible tactile.
- **Do** écrire en toutes lettres tout statut ou niveau de confiance porté par une couleur.
- **Do** réserver Literata 600 aux titres de livres.
- **Do** vérifier chaque écran en clair et en sombre.
- **Do** dire d'où vient une information, à côté d'elle : la BnF, Google Books ou la tranche.
- **Do** dimensionner en `min-h-*` ce qui peut s'allonger (une traduction, un titre long).

### Don't:

- **Don't** emprunter les codes de la librairie en ligne : bandeaux promo, étoiles, prix barrés,
  carrousels de couvertures.
- **Don't** habiller l'écran en bouquinerie d'autrefois : fond crème, texture de papier jauni,
  ornements.
- **Don't** mettre en avant jauges, pourcentages, scores ou graphiques comme dans un tableau de
  bord.
- **Don't** colorer le statut d'un livre, ni mettre un prix ou une couverture en vedette.
- **Don't** introduire une couleur d'accent hors de `primary`, ni une couleur qui ne dit rien.
- **Don't** utiliser une ombre pour hiérarchiser.
- **Don't** charger une police ou une icône depuis un CDN.
- **Don't** afficher un texte à lire sous 14 px.
