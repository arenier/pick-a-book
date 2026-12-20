# Décision — impeccable dans le flux de conception de l'interface

> **Niveau inférieur, pas un ADR.** Outillage de conception : il ne change ni l'architecture, ni le
> design system de l'[ADR 0012](../adr/0012-design-system-de-l-interface.md), ni les choix de la
> [note 0002](0002-grandes-lignes-du-design-system.md). Cette note se révise sans nouvel ADR.

## Statut

**Décidé le 2026-12-15.** Le skill [impeccable](https://impeccable.style/docs/) rejoint le flux
Spec Kit pour toute feature qui touche l'interface de `apps/web`. Il cadre la surface avant le plan
et relit l'écran avant la PR. Il ne remplace ni une spec, ni une rule, ni la revue de PR.

## Constat

Les rules front ([`design-system.md`](../../.claude/rules/frontend/design-system.md), `i18n.md`,
`semantic-html.md`, `loading-states.md`) disent ce qu'un écran doit respecter, ligne à ligne. Rien
ne cadre l'écran **avant** qu'on l'écrive : hiérarchie, parcours, états, ton. Rien ne le relit non
plus **comme un écran**, une fois rendu. Spec Kit décrit le comportement, la revue de PR lit le
diff, et l'interface se juge entre les deux, faute d'un temps prévu pour ça.

## Décision

**Installation.** Le plugin est déclaré dans `.claude/settings.json` (`extraKnownMarketplaces` et
`enabledPlugins`), épinglé sur une version du dépôt `pbakaus/impeccable` (`ref`). Claude Code propose
de l'installer à l'ouverture du dépôt, une fois le dossier approuvé ; sur Claude Code on the web,
c'est le hook `.claude/hooks/session-start.sh` qui l'installe, à la même version. Le skill embarque
sa propre CLI (détecteur compris), sans dépendance au `package.json`. Changer de version, c'est
changer ce `ref` dans une PR.

| Étape du flux | Commande | Ce qu'elle produit |
|---|---|---|
| Après `/speckit-specify`, avant `/speckit-plan` | `/impeccable shape <surface>` | Un brief de conception confirmé, rangé dans `specs/NNN-*/design-brief.md`, que le plan lit par sa ligne « Design Brief » (template `.specify/templates/plan-template.md` ; un plan existant la reçoit, ou l'actualise, à chaque replanification) |
| Pendant `/speckit-implement`, tâches d'interface | `/impeccable` avec la demande de la tâche | Le code de l'écran, sous les rules du dépôt (voir plus bas) |
| Avant la PR, écran touché | `/impeccable audit <surface>`, qui passe aussi le détecteur du skill sur les fichiers | Les défauts mécaniques et techniques (a11y, responsive, performance), corrigés dans la PR |
| À la demande | `critique`, `polish`, `clarify`, `harden`, `adapt`, `layout`, `typeset` | Une revue ou une passe ciblée, sur un écran nommé |

- **Le contexte produit et visuel vit dans `apps/web`** : `apps/web/PRODUCT.md` (qui utilise
  l'app, dans quelle situation, pour quoi faire) et `apps/web/DESIGN.md` (le système visuel tel
  qu'il est livré, avec le sidecar `design.json` qu'impeccable écrit à côté). C'est là
  qu'impeccable les cherche quand la cible est `apps/web`. Ils s'écrivent en français, comme
  le reste de la doc.
- **La note 0002 reste l'autorité** sur les tokens, la typographie et le mode sombre, avec leurs
  mesures. `DESIGN.md` les **décrit** à partir du code (`/impeccable document`), il ne les décide
  pas. Un token change d'abord dans la note 0002 et dans la feuille de `libs/shared/ui`, puis
  `DESIGN.md` se régénère dans la même PR.
- **Les rules du dépôt l'emportent** sur les réflexes du skill : composant dans `libs/shared/ui`,
  aucun texte en dur, cible de 44 px, tokens plutôt que valeurs, rien chargé depuis un CDN, test de
  contrat écrit d'abord. Une recommandation d'impeccable qui les contredit est écartée, ou fait
  changer la rule par une PR à part.
- **Pas de hook pour l'instant.** Le plugin installe un hook qui passe le détecteur après chaque
  édition, actif par défaut. `.impeccable/config.json`, versionné à la racine, le coupe
  (`hook.enabled: false`, écrit par `/impeccable hooks off`). Le rallumer change le dépôt, et passe
  donc par une PR qui révise cette note. D'ici là, le détecteur tourne une fois, par `audit`, avant
  la PR.
- **Une exception du détecteur est versionnée avec sa raison** : `/impeccable hooks ignore-value …
  --reason "…"`, dans `.impeccable/config.json`, relue en PR comme une suppression de
  lint. `ignore-file` et `ignore-rule`, qui taisent trop, demandent l'accord de l'auteur. Les
  exceptions privées (`config.local.json`) ne sont pas versionnées.

## Limites

- `shape` et `init` mènent un entretien : ils demandent l'auteur, ils ne tournent pas en tâche de
  fond.
- `live` et `generate` demandent un serveur de dev lancé et un navigateur piloté. Ils restent
  ponctuels, hors du flux.
- Les rapports de `critique` (`.impeccable/critique/`) sont des traces de travail : ils
  ne sont pas versionnés.
- `PRODUCT.md` et `DESIGN.md` n'existent pas encore : ils s'écrivent par `/impeccable init`
  (entretien) puis `/impeccable document`, dans une PR à part. D'ici là :
  - une **retouche** d'un écran existant (`audit`, `polish`, `clarify`…) s'appuie sur le code et la
    note 0002 ;
  - un **nouvel écran** attend `PRODUCT.md` : son `shape` commence par `/impeccable init`, et
    `apps/web/PRODUCT.md` entre dans la PR de la spec, avant le plan. Pas de `shape` sans lui.

## Quand revoir

- Une mise à jour de Spec Kit réécrit `.specify/templates/plan-template.md` : la ligne « Design
  Brief » doit y revenir dans la même PR, sinon le plan ne lit plus le brief.
- Ses recommandations contredisent les rules plus souvent qu'elles ne les complètent, sur plusieurs
  features.
- `DESIGN.md` et la note 0002 divergent malgré la régénération : il faudra n'en garder qu'un.
- Le skill change de format de `PRODUCT.md` ou de `DESIGN.md`, ou cesse d'être maintenu.
