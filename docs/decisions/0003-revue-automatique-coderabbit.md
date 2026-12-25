# Décision — revue des PR : à la demande, par le label `claude`

> **Niveau inférieur, pas un ADR.** Outillage de relecture : aucune décision d'architecture, rien
> dans le code ni dans l'infrastructure ne change. Cette note se révise sans nouvel ADR.

## Statut

**Décidé le 2026-12-14, révisé le 2026-12-25.** La routine cloud
[`routines/pr-review`](../../routines/pr-review/README.md) relit les PR **à la demande**, par le label
`claude`, et ce label se pose sur toute PR qui ne change pas que de la prose. La première version
confiait la revue de chaque PR à CodeRabbit, qui ne la fait plus.

## Constat

La routine relisait chaque PR à son ouverture. Elle a cessé de poster sans que rien ne le signale :
aucun de ses commentaires sur les quarante dernières PR, et les PR #83 à #88 ont été mergées sans
revue. Elle dépend de pièces qui cassent sans bruit : déclencheurs réglés dans l'interface de
claude.ai, checkout d'`arenier/claude-skills` vérifié identique à sa `main`, token ambiant, repli à la
main. Pour un projet tenu seul, ce coût d'entretien est trop élevé pour une revue qui doit passer sur
**chaque** PR. La revue est donc passée à CodeRabbit le 2026-12-14.

**Depuis la PR #100 (2026-12-20), CodeRabbit ne relit plus d'office** : il commente chaque PR pour dire
que le dépôt n'a pas de revue automatique, faute de 10 étoiles. La routine ne partait plus que sur
demande, et on ne demandait plus : de la PR #108 à la PR #133, aucune revue n'a été postée, code
compris. Une seule portait le label, la #132, fusionnée quatre minutes après.

## Décision

| Revue | Outil | Quand |
|---|---|---|
| Confrontée aux rules et aux ADR | Skill `pr-review` (routine) | Label `claude`, posé dès que la CI est verte |
| La même, en local | `/pr-review` | La routine ne répond pas |
| Traitement d'une revue postée | Skill `pr-review-triage` | Avant toute fusion |

- **Toute PR est concernée, sauf celle qui ne change que de la prose.** Le détail (qui pose le label,
  quoi faire si rien ne vient, quand redemander) est dans la rule
  [`commits-and-pull-requests.md`](../../.claude/rules/commits-and-pull-requests.md).
- **Un label, plutôt qu'une revue à l'ouverture.** La revue à l'ouverture s'était arrêtée sans que
  personne le voie. Ici la fusion attend la revue : si elle manque, on s'en aperçoit. Elle passe aussi
  sur une PR prête, pas sur chaque push.
- **Une seule source de critères** : une règle à faire respecter en revue s'écrit dans une rule.
- **CodeRabbit reste installé, sans qu'on compte dessus.** Son commentaire offre une case « Trigger
  review » pour lancer une revue à la main ; non vérifié : si elle est gratuite pour ce dépôt.

## Réglages de CodeRabbit

Ils ne servent que pour une revue lancée à la main.

- `language: fr-FR` : la doc et les corps de PR sont en français.
- `profile: chill` : moins de remarques de détail ; passer à `assertive` si la revue laisse filer
  trop de choses.
- Exclus de la revue : `yarn.lock`, les instantanés `meta/` des migrations Drizzle (générés), et
  Spec Kit importé tel quel (`.specify/`, skills `speckit-*`).
- **Biome désactivé** : formateur et linter concurrents d'oxfmt et d'oxlint
  ([ADR 0008](../adr/0008-lint-et-format-oxlint-oxfmt.md)), ses avis contrediraient la CI.

## Limites

- Rien dans la CI n'impose la revue : la règle tient par la discipline de qui fusionne.
- La routine ne lance ni lint, ni test, ni build : elle lit le code, la CI fait le reste.
- CodeRabbit ne suit pas les liens d'une rule vers son ADR : ce qui doit être vérifié en revue est
  **énoncé dans la rule**.

## Quand revoir

- Une PR de code est fusionnée sans revue malgré la règle : l'imposer alors par un contrôle de la CI.
- La routine manque plusieurs PR de suite, ou CodeRabbit relit de nouveau le dépôt d'office.
