# Mode d'emploi — Spec-driven development (Spec Kit)

`CLAUDE.md` liste les commandes Spec Kit disponibles ; ce document est le mode d'emploi concret :
dans quel ordre les enchaîner, ce que chacune attend en entrée et produit en sortie, et comment
s'articuler avec les ADR et les issues GitHub. Toute feature non triviale passe par ce pipeline
avant le code — `specs/NNN-nom-feature/` en reste la source de vérité durable.

## Vue d'ensemble

```
/speckit-constitution   (rare — principes projet, déjà posés dans .specify/memory/constitution.md)
        │
/speckit-specify        crée specs/NNN-nom-feature/spec.md
        │
/speckit-clarify        (optionnel) désambiguïse spec.md — à faire avant /speckit-plan
        │
/impeccable shape       (interface seulement) brief de conception → specs/NNN-nom-feature/design-brief.md
        │
/speckit-plan           crée plan.md (+ artefacts de conception) à partir de spec.md
        │
/speckit-tasks          découpe plan.md en tasks.md, ordonné par dépendance
        │
/speckit-analyze        (optionnel) vérifie la cohérence spec.md / plan.md / tasks.md
        │
/speckit-implement       exécute tasks.md — TDD, une tâche à la fois
        │
/simplify               (lancé par le hook after_implement) nettoie le code écrit, à comportement constant
        │
/impeccable audit       (interface seulement) relecture de l'écran, détecteur compris, avant la PR
        │
/speckit-taskstoissues   (optionnel) convertit tasks.md en issues GitHub, pour un suivi partagé
```

Chaque flèche est un passage de relais entre documents, pas seulement entre commandes : une étape
lit le document produit par la précédente, jamais la conversation qui l'a précédée. C'est ce qui
permet de reprendre le pipeline à froid (nouvelle session, autre contributeur) à n'importe quelle
étape.

## Étape par étape

### 1. `/speckit-constitution` — rarement rejoué

Établit ou amende `.specify/memory/constitution.md`, qui reflète les principes de `CLAUDE.md` et
des rules de `.claude/rules/` (TDD, hexagonal, bounded contexts, pas de `as`, outillage unique,
français/anglais). Ne pas y toucher au fil d'une feature : un principe qui doit changer se discute et se versionne pour lui-même, avec bump
sémantique (MAJOR/MINOR/PATCH — voir la section *Governance* de la constitution).

### 2. `/speckit-specify` — le point d'entrée d'une feature

Prend une description en langage naturel de la feature et écrit ou met à jour
`specs/NNN-nom-feature/spec.md` : comportement attendu, scope, critères d'acceptation. C'est la
**source de vérité** du *quoi* — pas du *comment*, ni du *pourquoi transverse* (ça, c'est un ADR).

Ce que la spec met hors scope sans qu'une issue ou un ADR le porte déjà s'ajoute au parking,
[`docs/parking.md`](parking.md), dans le même commit : une idée reportée ne doit pas se perdre dans
les *Assumptions* d'une spec que personne ne relira.

Si la feature bute sur une décision d'architecture non tranchée (un nouveau choix de stockage, un
changement de bounded context...), la spec ne tranche pas à sa place : elle le signale, et un ADR se
rédige séparément (voir [`docs/adr/README.md`](adr/README.md)) — le plan qui suit vérifie ensuite sa
conformité aux ADR actés.

### 3. `/speckit-clarify` — optionnel, mais avant `/speckit-plan`

Pose jusqu'à 5 questions ciblées sur les zones sous-spécifiées de `spec.md`, et encode les réponses
dans le document. Utile dès que la spec a été écrite vite ou par quelqu'un d'autre que celui qui va
la planifier — une clarification tardive (après `/speckit-plan`) coûte un aller-retour en plus.

### 3 bis. `/impeccable shape` — l'écran, avant le plan

Pour une feature qui touche un écran de `apps/web` seulement. Le skill
[impeccable](decisions/0004-impeccable-dans-le-flux-de-conception.md) mène un court entretien
(qui, dans quelle situation, quels états) et rend un brief de conception confirmé, sans code. Le
ranger dans `specs/NNN-nom-feature/design-brief.md` : la ligne « Design Brief » du template de plan
(`.specify/templates/plan-template.md`) le fait lire par `/speckit-plan` — pour un plan qui existe
déjà, voir « Repartir d'une feature existante » —, et l'étape suivante peut reprendre à froid. Le brief ne tranche ni le comportement (c'est la spec) ni les tokens (c'est la
[note 0002](decisions/0002-grandes-lignes-du-design-system.md)). Tant
qu'`apps/web/PRODUCT.md` n'existe pas, le `shape` d'un nouvel écran commence par `/impeccable init`,
et `PRODUCT.md` entre dans le même commit que la spec.

### 4. `/speckit-plan` — traduit la spec en conception

Lit `spec.md`, vérifie sa conformité à `.specify/memory/constitution.md` et aux ADR actés, et
produit `plan.md` : découpage technique, contextes touchés, interfaces/DTO de frontière si
plusieurs bounded contexts sont impliqués. C'est ici que la règle « un contexte n'importe jamais un
autre contexte » (ADR 0002/0010) se traduit en conception concrète — pas seulement en code a
posteriori.

### 5. `/speckit-tasks` — découpe en travail exécutable

Transforme `plan.md` en `tasks.md` : une liste de tâches ordonnées par dépendance, chacune assez
petite pour un cycle TDD complet (rouge/vert/refactor). Une tâche qui ne tient pas dans un cycle
TDD est probablement encore un morceau de plan, pas une tâche.

### 6. `/speckit-analyze` — optionnel, avant d'implémenter

Relit `spec.md`, `plan.md` et `tasks.md` ensemble et signale les incohérences (une tâche qui ne
couvre aucun critère d'acceptation, un critère sans tâche, une contradiction entre spec et plan).
Non destructif — il ne corrige rien, il pointe. À faire sur une feature dont les artefacts ont
été écrits ou amendés par des passes séparées.

### 7. `/speckit-implement` — exécute `tasks.md`

Traite les tâches dans l'ordre, en TDD systématique (test rouge d'abord, code minimal, refactor —
[`.claude/rules/tdd.md`](../.claude/rules/tdd.md)). Respecte l'architecture hexagonale et les
frontières de bounded context au fil de l'exécution, pas en rattrapage après coup.

Une tâche qui dessine un écran passe par `/impeccable`, sous les rules du dépôt
([`.claude/rules/frontend/impeccable.md`](../.claude/rules/frontend/impeccable.md)). Avant la PR,
et après le `/simplify` de l'étape 7 bis, l'écran touché passe par `/impeccable audit`, qui lance
aussi le détecteur du skill ; ce qu'il trouve se corrige dans la PR.

### 7 bis. `/simplify` — le code écrit, avant la PR

`/speckit-implement` le lance de lui-même à la fin de chaque exécution, par le hook
`after_implement` de [`.specify/extensions.yml`](../.specify/extensions.yml). Une feature livrée en
plusieurs PR y passe donc à chaque PR. Le skill est fourni par Claude Code ; il cherche les
réutilisations manquées, la complexité inutile et le travail superflu, puis applique ses
corrections. Il ne cherche pas les bugs : c'est le rôle de la revue de PR.

- **Périmètre** : le code de la branche depuis `origin/main`, commits compris. Une exécution qui n'a
  changé que de la doc ou des specs s'en passe.
- **À comportement constant** : c'est le *refactor* du cycle TDD. Les tests existants restent verts
  sans qu'on change ce qu'ils affirment. Une correction qui demande un autre comportement repasse
  par la spec.
- **Les rules du dépôt l'emportent.** En particulier, les copies voulues ne se fusionnent pas :
  contrat d'API recopié dans une slice, types semblables de deux contextes
  ([`fix-twins.md`](../.claude/rules/shared/fix-twins.md), « Look-alikes that are not twins »).
- **Après lui**, `yarn check` repasse, puis `/impeccable audit` si un écran a changé.

### 8. `/speckit-taskstoissues` — optionnel

Convertit `tasks.md` en issues GitHub, quand le suivi doit être visible en dehors du repo (plusieurs
contributeurs, suivi externe). L'issue référence la spec, elle ne la duplique pas — voir
l'articulation ci-dessous.

## Articulation avec les ADR et les issues

Trois documents, trois portées, à ne pas confondre :

| Document | Portée | Fréquence de révision |
|---|---|---|
| **ADR** (`docs/adr/`) | Décision d'architecture transverse, applicable au-delà d'une feature | Rare — un ADR actif l'emporte sur une spec qui le contredirait |
| **Spec** (`specs/NNN-.../spec.md`) | Comportement et scope d'une feature précise | Repasse par la spec à chaque évolution de cette feature |
| **Issue GitHub** | Entrée de discussion et suivi | Référence la spec, ne la duplique jamais |

Une spec qui révèle un besoin de décision transverse renvoie vers l'écriture d'un ADR — elle ne
tranche jamais à sa place. Le détail de cette articulation est acté dans
[`.specify/memory/constitution.md`](../.specify/memory/constitution.md) (section *Articulation avec
les ADR et les issues*) ; ce document-ci n'en est que le mode d'emploi pratique.

## Repartir d'une feature existante

`specs/NNN-nom-feature/` est gardé durablement dans le repo, pas nettoyé une fois la feature livrée
— c'est la référence à relire avant toute évolution ultérieure de cette feature. Faire évoluer une
feature déjà spécifiée :

1. Rouvrir `specs/NNN-nom-feature/spec.md`, pas repartir d'une conversation.
2. `/speckit-specify` avec la description du changement, pour mettre `spec.md` à jour.
3. Si le changement touche un écran de `apps/web`, `/impeccable shape <surface>` pour mettre à jour
   `specs/NNN-nom-feature/design-brief.md`. La ligne « Design Brief » du `plan.md` se réécrit
   alors depuis le brief, ajoutée si elle manque, actualisée sinon : `/speckit-plan` garde un plan
   existant tel quel.
4. Reprendre le pipeline à partir de `/speckit-plan` (ou `/speckit-clarify` si le changement rouvre
   une ambiguïté).

Ne jamais coder un changement de comportement sur une feature spécifiée sans repasser par sa spec —
c'est la règle actée dans `CLAUDE.md` (« Toute évolution ultérieure de cette feature repasse par la
spec avant le code, jamais l'inverse »).
