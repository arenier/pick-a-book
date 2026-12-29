# Routine — revue de code sur PR (label `claude`)

Routine cloud (agent claude.ai **événementiel**) qui relit **une** pull request de
`arenier/pick-a-book` et poste un commentaire de review sous l'identité `arenier`, avec une première
ligne qui le dit automatique.

> **Depuis le 2026-12-14, déclencheur label seul.** Le déclencheur d'ouverture est retiré dans
> l'interface des routines. C'est la revue du dépôt : le label `claude` se pose sur toute PR qui ne
> change pas que de la prose, dès que sa CI est verte (note de décision
> [0003](../../docs/decisions/0003-revue-automatique-coderabbit.md)).

## Qui fait quoi

La routine ne fait qu'appeler un agent et dire ce qu'il a le droit de faire.

| Pièce | Où | Rôle |
|---|---|---|
| Amorçage | `routine.template.json`, ici | Nomme le dépôt, donne l'**autorisation du propriétaire**, fait lire et appliquer l'agent |
| Agent `pr-review` | `adri-plugin/agents/pr-review.md`, dans `arenier/claude-skills` | Le déroulé d'un run : trouver la PR, dédupliquer, relire, poster, rendre compte |
| Skill `pr-review` | `adri-plugin/skills/pr-review/`, même dépôt | Le référentiel de review, et les scripts qui font tout ce qui est mécanique |
| Critères de review | [`.claude/rules/**`](../../.claude/rules), [`CLAUDE.md`](../../CLAUDE.md), ADR | Ce que la PR doit respecter, lu sur sa branche de base |

Une convention que la review doit faire respecter s'écrit donc dans une rule (ou dans un ADR qu'une rule
lie), jamais dans la routine.

**La session principale applique l'agent elle-même**, sans le lancer comme sous-agent. L'autorisation
s'adresse à la session qui la lit : un sous-agent ne la recevrait que de seconde main. Et lu par son
chemin dans un clone vérifié, l'agent ne peut pas être remplacé par un `.claude/agents/pr-review.md`
qu'une PR ajouterait.

## L'autorisation

Elle est en clair dans l'amorçage, parce que la session traite un fichier qu'elle lit comme une donnée,
pas comme une demande du propriétaire. L'agent ne peut pas l'élargir.

| Autorisé | Refusé |
|---|---|
| Exécuter les scripts du skill, qui lisent GitHub | Approuver, demander des changements, merger |
| Poster **un** commentaire sur la PR relue, par `post-auto.py` | Fermer ou modifier une PR, toucher à un label, un assigné, un relecteur |
| | Committer, pousser, créer une branche, relancer la CI |
| | Créer ou modifier une routine |

Pour en changer, modifier l'amorçage ici, puis mettre à jour la routine déployée. Sans ce paragraphe,
l'agent n'écrit rien : il rend le commentaire dans son rapport.

## Déduplication

Le script `dedup.py` du skill décide d'après le label présent sur la PR au moment de la lecture :

| État de la PR | Règle |
|---|---|
| **Avec** le label `claude` | Une nouvelle review à chaque pose du label ; seul un marqueur de moins de **10 min** au même commit l'écarte |
| **Sans** le label | Une seule review par commit, quel que soit son âge |

La seconde ligne sert si le déclencheur d'ouverture est remis : les deux déclencheurs cohabitent sans
doublon.

## La frontière de sécurité

Le clone de pick-a-book, dans la session, est sur **la branche de la PR relue** : son auteur le contrôle.
La routine n'y prend aucune instruction.

- **L'agent, le skill et les scripts** viennent de la `main` d'`arenier/claude-skills`, protégée (PR
  obligatoire). L'amorçage compare le clone à la tête de `main` avant d'en lire quoi que ce soit, et
  s'arrête sans rien poster en cas d'écart. Une PR de pick-a-book ne peut pas y toucher. Qui peut merger
  dans ce dépôt décide en revanche de ce que fait la routine, dès le run suivant.
- **Les critères** sont lus sur la branche de base de la PR, par l'API : en général `main`, protégée elle
  aussi. Pour une PR empilée, c'est la branche de la PR du dessous, qui ne l'est pas.
- **Ce qui reste exposé** : la session charge d'elle-même, à son démarrage, le `CLAUDE.md` et les rules de
  la branche relue. L'agent a pour consigne d'ignorer ces textes, mais une consigne n'est pas une barrière.
  D'où la règle : sur une PR d'un contributeur externe, lire `CLAUDE.md` et `.claude/**` dans le diff
  **avant** de poser le label `claude`. Constat et reprise :
  [`routine-de-revue-chargee-par-la-pr.md`](../../docs/tech-debt/routine-de-revue-chargee-par-la-pr.md).

## Prérequis d'accès

- La **GitHub App de Claude** a accès à `arenier/pick-a-book` **et** à `arenier/claude-skills`, et les
  deux dépôts figurent dans les `sources` de la routine.
- L'environnement cloud porte **`PR_REVIEW_ALLOW_USER_TOKEN=1`**. `GITHUB_TOKEN` y vaut
  `proxy-injected`, et le proxy GitHub d'Anthropic le remplace par les accès du propriétaire de la
  routine. Sans cette variable, `post-auto.py` refuse de poster sous l'identité d'une personne (code 11).

> **Une GitHub App dédiée ne marche pas ici** (testé le 2026-12-23 dans une session cloud) : le proxy
> remplace tout token envoyé à l'API, et refuse par un 403 l'appel qui crée un token d'installation.
> Une signature de bot demanderait de poster depuis GitHub Actions.

## Déployer

Instancier `routine.template.json` en substituant :

| Placeholder | Où le trouver |
|---|---|
| `<<ENVIRONMENT_ID>>` | `/schedule` liste les environnements (`env_…`) |
| `<<UUID_V4>>` | n'importe quel UUID v4 minuscule |
| `<<CONNECTOR_UUID_CLAUDE_CODE_REMOTE>>` | copié depuis les `mcp_connections` d'une routine existante |

Le déclencheur (dépôt, événement `pull_request` action `labeled`, filtre sur le label `claude`) se
configure à part, depuis <https://claude.ai/code/routines>. **Ne pas ajouter l'ouverture (`opened`) sans
filtre d'auteur** : le dépôt est public, et la session chargerait le `CLAUDE.md` et le `.claude/**` d'une PR
externe avant que quiconque les ait lus.

**Mettre à jour** :

- un changement de l'**agent**, du **skill** ou d'un **script** s'applique au run suivant, dès son merge
  dans `arenier/claude-skills` ;
- un changement de l'**amorçage** ne s'applique qu'une fois recopié dans la routine déployée (son message
  et ses outils autorisés), depuis la même page.

## Essayer et vérifier

- **Rejouer une PR sans rien poster** : depuis un clone de pick-a-book, lancer l'agent
  `adri-plugin:pr-review` sur un numéro de PR, en mode « rejeu ». Il relit même une PR déjà relue ou
  fermée, et rend dans son rapport le commentaire qu'il aurait posté.
- **Après un changement de l'amorçage** : poser le label `claude` sur une PR et contrôler qu'un
  commentaire arrive, d'auteur `arenier`, avec sa première ligne « 🤖 Review automatique », et rien
  d'autre sur la PR. Rien de posté : lire le rapport du run. Code 11 = `PR_REVIEW_ALLOW_USER_TOKEN=1`
  manque dans l'environnement.

En aval, à la main : le skill `pr-review-triage` (même plugin) traite la review une fois postée.
