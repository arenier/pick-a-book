# Product

<!-- impeccable:product-schema 1 -->

> Contexte produit lu par le skill impeccable quand la cible est `apps/web`
> ([note 0004](../../docs/decisions/0004-impeccable-dans-le-flux-de-conception.md)). Les intitulés
> de section restent ceux du format d'impeccable, que son outillage lit ; le contenu est en
> français. Ce fichier ne décide rien : il résume ce que les specs et les ADR ont tranché, et ce
> que l'auteur a confirmé à l'entretien du 2026-12-20. Il ne se réécrit pas sans son accord.

## Platform

web

## Users

**Utilisateur principal : l'auteur du projet**, qui chine des livres en ressourcerie **pour sa
propre lecture et sa collection**, pas pour les revendre.

- **En ressourcerie** : au téléphone, debout, souvent d'une seule main, entre deux rayonnages, sous
  une lumière qui va du néon au coin sombre. Le geste : photographier une étagère, attendre
  l'analyse, puis parcourir vite la liste des livres pour décider lesquels prendre.
- **Plus tard, à la maison** : rouvrir ses envois passés dans l'historique, revoir la photo à côté
  des livres détectés, relancer une analyse qui n'a pas abouti.

**Second public : une personne qui héberge sa propre instance.** Le projet est open source :
l'interface doit lui être compréhensible sans explication. L'auteur reste le premier utilisateur à
servir ; aucun autre public n'est visé (ni revendeurs, ni personnel de ressourcerie).

## Product Purpose

Dire, devant une étagère, **quels livres valent d'être pris**. La chaîne produit enchaîne quatre
étapes (ADR 0003, ADR 0010) :

1. **reconnaissance** : la photo donne des couples `(auteur, titre)` lus sur les tranches ;
2. **réconciliation** : chaque livre lu est confronté au catalogue général de la BnF ;
3. **enrichissement** : la notice donne de quoi juger le livre ; Google Books complète un
   résumé absent, sans être conservé (spec 004) ;
4. **curation** : le livre est rapproché de la liste de souhaits et des préférences de
   l'utilisateur.

**Le succès** : en quelques secondes devant l'étagère, l'utilisateur repère sur la liste un livre
**de sa liste de souhaits**, ou un livre **qui colle à ses préférences**, et sait qu'il peut se fier
à la ligne qu'il lit.

## Positioning

- **Ce que la reconnaissance lit n'est jamais présenté comme un fait.** Seul le catalogue de la BnF
  confirme qu'un livre existe : la réconciliation en aval est le filet anti-hallucination, pas
  l'OCR (ADR 0005, ADR 0014).
- **Le verdict est personnel.** Le produit ne note pas les livres dans l'absolu et n'en estime pas
  le prix : il dit si un livre intéresse **cet** utilisateur, au vu de ce qu'il cherche et de ce
  qu'il aime.

## Operating Context

- **Envoi** : appareil photo du téléphone ou galerie ; JPEG, PNG, WebP ou HEIC, 20 Mo au plus.
  L'analyse prend une trentaine de secondes, pendant lesquelles l'écran le dit.
- **Réseau mobile incertain** : une coupure se signale comme telle, distincte d'une panne du
  service.
- **Volume** : 20 à 200 photos par mois. L'API plafonne les analyses et les envois par jour
  (spec 002) ; l'utilisateur l'apprend par un message qui dit ce qui est conservé et quand
  réessayer.
- **Historique** : chaque photo et son résultat sont conservés ; on les retrouve du plus récent au
  plus ancien, avec date, vignette et issue de l'analyse.

## Capabilities and Constraints

**Livré** : envoi d'une photo et liste des livres détectés (spec 001) ; historique des envois,
détail d'un envoi et relance d'une analyse (spec 002) ; réconciliation bibliographique, où chaque livre
reçoit un statut : « confirmé », « ambigu », « non trouvé », ou « non vérifié » quand le catalogue ne
répond pas (spec 003, US1) ; fiche d'un livre confirmé, avec un résumé de Google Books quand la BnF n'en a
pas (spec 004).

**À venir** : curation, encore sans spec, qui rapproche un
livre de la bibliothèque, de la liste de souhaits et des préférences en texte libre de
l'utilisateur (ADR 0010).

**Vocabulaire** :

- « historique des envois », jamais « bibliothèque d'uploads » ;
- « bibliothèque » désigne les livres que l'utilisateur possède (contexte `curation`) ;
- la **confiance** de la reconnaissance et le **score de réconciliation** sont deux mesures
  distinctes, jamais fusionnées (ADR 0014) ;
- un livre « non trouvé » se dit **« inconnu du catalogue »** : le catalogue ne le connaît pas, ce
  qui ne veut pas dire que le livre n'existe pas (spec 003, FR-009) ;
- un livre confirmé sans qu'aucun auteur ait été lu est **« confirmé sur le titre seul »**, la
  preuve la plus faible du filet (spec 003, FR-022).

**Contraintes** :

- interface en français (source) et en anglais, selon la langue du navigateur ; l'API ne renvoie
  jamais de texte destiné à l'utilisateur (ADR 0011) ;
- un seul compte, identifié par un identifiant technique fixe, sans authentification (parking) ;
- front servi en statique par Firebase Hosting, à la même adresse que l'API, routé par fragment d'URL ; rien
  n'est chargé depuis un autre site, polices comprises ;
- **la source se cite** : partout où s'affiche une forme de référence ou un candidat tiré du
  catalogue, l'écran nomme le catalogue général de la BnF (Licence Ouverte, spec 003, FR-023) ;
- **le score de réconciliation ne s'affiche pas**, ni les données gardées pour analyser les erreurs ;
  l'écran n'en montre que la conséquence la plus nette, « confirmé sur le titre seul » (spec 003,
  FR-018) ;
- **pas de correction manuelle** : l'utilisateur ne ressaisit ni titre ni auteur ; une lecture
  mauvaise se corrige en renvoyant une photo (spec 003, décision du 27/09/2026).

**Pas encore décidé** :

- la place à l'écran de ce que l'utilisateur **possède déjà** : la bibliothèque fait partie de la
  curation (ADR 0010), mais l'auteur ne l'a pas retenue parmi les signaux à montrer en premier ;
- comment l'écran départage liste de souhaits et préférences quand les deux existent ;
- comptes réels, rétention des photos, identification de l'édition exacte : au parking.

## Brand Commitments

- **Nom** : « pick-a-book », en minuscules, tel que l'affiche l'application.
- **Voix** : vouvoiement ; phrases courtes et factuelles ; un message d'échec dit ce qui s'est
  passé et ce que l'utilisateur peut faire ensuite, sans jargon technique ; typographie française
  (espace insécable avant « : ; ! ? », apostrophe `’`, points de suspension `…`).
- Les engagements visuels (palette neutre, Literata pour les titres de livres, mode sombre qui suit
  le système) relèvent de la [note 0002](../../docs/decisions/0002-grandes-lignes-du-design-system.md)
  et sont décrits dans `DESIGN.md`.

## Evidence on Hand

- **Photos réelles d'étagères** : le jeu de référence du bench (`tools/bench`, photos dans un bucket
  privé, non versionnées), avec sa vérité terrain (`tools/bench/ground-truth.yaml`) et un témoin
  négatif sans aucune tranche lisible.
- **Catalogues de textes** fr et en des slices `photo-upload`, `upload-history` et `reconciliation`.
- **Absent, à ne pas inventer** : logo, illustration, photo de marque, témoignage, utilisateur
  autre que l'auteur, chiffre d'usage. L'icône de l'onglet est encore celle du gabarit.

## Product Principles

1. **La décision devant l'étagère d'abord.** Ce qui aide à choisir un livre passe avant tout le
   reste de l'écran ; le reste attend le retour à la maison.
2. **Ne jamais faire passer une lecture pour un fait.** Un livre n'est « confirmé » que par le
   catalogue ; « non vérifié » ne se confond jamais avec « non trouvé ».
3. **Le signal est personnel.** Liste de souhaits et préférences priment sur toute information
   générale sur le livre.
4. **Rien ne se perd sans le dire.** Une photo et son résultat se retrouvent dans l'historique ; un
   refus explique pourquoi et quelle est l'étape suivante.
5. **Compréhensible sans mode d'emploi**, pour l'auteur comme pour qui héberge sa propre instance.

## Accessibility & Inclusion

- **WCAG 2.2 AA**, vérifié par axe-core dans les thèmes clair et sombre (note 0002).
- **Usage à une main** : cibles tactiles de 44 px au moins, actions principales en pleine largeur.
- **La couleur n'est jamais seule** à porter une information : un statut ou un niveau de confiance
  s'écrit toujours en toutes lettres.
- Mouvements réduits respectés (`prefers-reduced-motion`).
- Deux langues, français et anglais.
