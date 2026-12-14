# Décision — revue automatique des PR par CodeRabbit

> **Niveau inférieur, pas un ADR.** Outillage de relecture : aucune décision d'architecture, rien
> dans le code ni dans l'infrastructure ne change. Cette note se révise sans nouvel ADR.

## Statut

**Décidé le 2026-12-14.** CodeRabbit relit automatiquement chaque PR. La routine cloud
[`routines/pr-review`](../../routines/pr-review/README.md) passe en revue **à la demande** seulement,
déclenchée par le label `claude`.

## Constat

La routine relisait chaque PR à son ouverture. Elle a cessé de poster sans que rien ne le signale :
aucun de ses commentaires sur les quarante dernières PR, et les PR #83 à #88 ont été mergées sans
revue. Elle dépend de pièces qui cassent sans bruit : déclencheurs réglés dans l'interface de
claude.ai, checkout d'`arenier/claude-skills` vérifié identique à sa `main`, token ambiant, repli à la
main. Pour un projet tenu seul, ce coût d'entretien est trop élevé pour une revue qui doit passer sur
**chaque** PR.

## Décision

| Revue | Outil | Quand |
|---|---|---|
| Automatique, ligne à ligne, à chaque push | **CodeRabbit** (`.coderabbit.yaml`) | Toute PR non draft |
| Approfondie, confrontée aux ADR | Skill `pr-review` (routine ou local) | À la demande : label `claude`, ou `/pr-review` |
| Traitement d'une revue postée | Skill `pr-review-triage` | À la main, quelle que soit l'origine de la revue |

- **Gratuit** : le dépôt est public, et l'offre open source de CodeRabbit donne les fonctions de
  l'offre Team sans abonnement.
- **Une seule source de critères** : CodeRabbit lit d'office `CLAUDE.md` et `.claude/rules/**/*.md`,
  et applique chaque rule aux seuls fichiers de son frontmatter `paths`, comme Claude Code. Aucune
  convention ne se recopie dans `.coderabbit.yaml` : une règle à faire respecter en revue s'écrit
  dans une rule, comme pour le skill `pr-review`.
- **Pas deux revues automatiques** : la routine garde son seul déclencheur par label. Deux revues
  systématiques sur chaque PR doubleraient le tri sans rien apporter.

## Réglages retenus

- `language: fr-FR` : la doc et les corps de PR sont en français.
- `profile: chill` : moins de remarques de détail ; passer à `assertive` si la revue laisse filer
  trop de choses.
- Exclus de la revue : `yarn.lock`, les instantanés `meta/` des migrations Drizzle (générés), et
  Spec Kit importé tel quel (`.specify/`, skills `speckit-*`).
- **Biome désactivé** : formateur et linter concurrents d'oxfmt et d'oxlint
  ([ADR 0008](../adr/0008-lint-et-format-oxlint-oxfmt.md)), ses avis contrediraient la CI.

## Limites

- CodeRabbit ne suit pas les liens d'une rule vers son ADR. Ce qui doit être vérifié en revue doit
  donc être **énoncé dans la rule**, pas seulement dans l'ADR qu'elle cite.
- Les PR qui touchent `domain`, `application` ou `bibliography` gagnent à recevoir en plus une revue
  `pr-review` par le label `claude`.

## Quand revoir

- CodeRabbit ferme ou restreint son offre open source, ou le dépôt devient privé.
- Ses revues se révèlent trop bruyantes ou trop pauvres sur les rules du dépôt après quelques PR.
