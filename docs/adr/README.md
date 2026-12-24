# Architecture Decision Records

Chaque fichier consigne **une décision prise** : ce qui a été décidé, pourquoi, ce que ça engage et
ce qui a été écarté. Un ADR n'est pas de la documentation d'architecture — il ne décrit pas comment
le système marche, il explique **pourquoi** il est comme ça, et **à quelles conditions** on en
changerait.

Le débat n'a pas lieu dans l'ADR : il a lieu dans l'**issue** (options, critères pondérés, mesures,
analyse de chaque candidat) et dans la **PR**. L'ADR en garde le résultat, assez court pour se lire
comme une décision et non comme un rapport d'étude.

## Ce qui mérite un ADR

Une décision mérite un ADR quand elle est **transverse** — elle touche au moins deux bounded
contexts ou les deux apps, ou elle établit une convention qu'une rule devra encoder — **et
coûteuse à défaire**. Les deux, pas l'un ou l'autre. Le reste a déjà sa place :

| La décision… | Vit dans |
|---|---|
| est transverse et coûteuse à défaire | un ADR, ici |
| est un choix plus volatil, sans impact structurel (fournisseur par défaut, grandes lignes d'un design) | une note de [`docs/decisions/`](../decisions/) |
| ne concerne qu'une feature | sa spec et son `research.md` (`specs/NNN-*/`) |
| est un raccourci assumé, avec un signal de reprise | une fiche de [`docs/tech-debt/`](../tech-debt/) |
| tient dans un module (version d'un modèle, région, bibliothèque interchangeable) | le code ou le `README.md` du module |

**Revenir sur ce qu'un ADR en vigueur a tranché demande toujours un nouvel ADR**, même si ce
retour, pris seul, resterait sous le seuil : passer `min_instances` à 1 se défait en une ligne,
mais défait l'ADR 0004 (« sans coût fixe »), d'où la règle de
[`infra.md`](../../.claude/rules/infra.md).

Une note de décision se révise sur place, sans nouvel ADR. C'est aussi là qu'un ADR délègue un
choix plus fin : l'ADR 0005 laisse le fournisseur VLM à la
[note 0001](../decisions/0001-fournisseur-vlm-par-defaut.md).

## Index

Il n'y a pas de tableau d'index ici : **la liste des fichiers est l'index** (triée par numéro, les
noms portent les titres), et le résumé de chaque décision en vigueur est dans « Décisions actées »
de [`CLAUDE.md`](../../CLAUDE.md), lu à chaque session. Un second tableau à tenir à la main serait
le fichier en conflit à chaque PR parallèle, et le premier à dériver.

## Ajouter un ADR

1. Ouvrir l'**issue** qui porte la décision : options examinées, critères pondérés, méthode,
   mesures, constats. C'est là qu'on délibère.
2. Copier [`0000-template.md`](0000-template.md) en `NNNN-titre-en-kebab-case.md`, `NNNN` étant le
   numéro suivant. Un numéro s'attribue à la création du fichier, ne se réserve pas et ne se
   réutilise jamais. Si deux branches prennent le même, celle mergée en second renumérote.
3. **Une décision par ADR.** « On prend A, et aussi B » fait deux ADR : aucun des deux ne pourrait
   être remplacé seul.
4. Rédiger au présent, en énonçant la décision : pas « on pourrait », mais « nous faisons ».
   Renvoyer à un ADR non écrit par son sujet, jamais par un numéro.
5. Remplir les quatre sections du modèle. Une section sans contenu porte « s.o. » et une phrase de
   raison, jamais une suppression : une section absente ne se distingue pas d'un oubli.
6. Ajouter la ligne de la décision dans « Décisions actées » de `CLAUDE.md`, et, si l'ADR établit
   une convention, **créer ou modifier la rule correspondante** dans `.claude/rules/` — dans la
   même PR, sinon la décision n'oblige personne
   ([`adr.md`](../../.claude/rules/adr.md)).
7. Le faire passer en PR, comme le code. **Le merge est l'acceptation.**

## Statuts

| Statut | Sens |
|---|---|
| **Accepté** | En vigueur. Un ADR arrive accepté : le merge de sa PR est la décision. |
| **Déprécié** | Ne s'applique plus, sans remplaçant (fonctionnalité retirée, technologie abandonnée). |
| **Remplacé par [NNNN]** | Une décision plus récente prend le dessus. Le nouveau porte « Remplace [NNNN] », dans la même PR. |

Quand un ADR n'en remplace un autre qu'en partie, l'ancien reste accepté et sa ligne de statut dit ce qui ne vaut plus :
« accepté, sauf X, remplacé par [NNNN] ».

Il n'y a pas de statut « proposé » : tant que la décision se discute, elle vit dans l'issue et la
PR, pas sur `main`. Ce qui reste à éprouver après la décision (un essai, une mesure) est une
conséquence, suivie par une issue ou une fiche de dette, pas un état de l'ADR.

**Un refus est une décision**, et arrive accepté lui aussi, avec un titre négatif (« Ne pas
adopter X pour Y ») : il oblige autant qu'une adoption, et c'est lui qu'on rediscuterait dans un an
faute de l'avoir écrit. Une proposition **abandonnée** sans décision ne produit aucun fichier :
l'issue se ferme et en garde la trace.

## Modifier un ADR

Un ADR accepté ne se réécrit pas et ne se supprime pas. Seule sa ligne de statut change après
coup :

- **les faits ont changé** : on écrit l'ADR qui le remplace, et l'ancien passe « Remplacé par
  [NNNN] », avec le lien, dans la PR du remplaçant ;
- **la décision tombe sans remplaçant** (fonctionnalité retirée, technologie abandonnée) : il passe
  « Déprécié », dans la PR qui retire ce qu'il gouvernait, et sa ligne quitte « Décisions actées ».

L'historique des décisions fait partie de la valeur du dossier.

## Les ADR antérieurs

Les ADR 0001 à 0015 suivent l'ancien modèle (critères pondérés, étude des candidats, question
ouverte) et le gardent, puisqu'un ADR accepté ne se réécrit pas. Les ADR marqués **Socle** ont été
rédigés a posteriori ; leurs sections « Alternatives » et « Conséquences » reconstituent le
raisonnement. Tous sont passés à « Accepté » avec cette procédure : leur statut « proposé »
signifiait « décidé, pas encore éprouvé par le code », état qui n'existe plus.
