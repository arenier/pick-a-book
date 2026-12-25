# Quickstart : vérifier la fiche d'un livre confirmé

Contrat : [contracts/book-card-api.md](contracts/book-card-api.md). Prérequis et démarrage : ceux de la
[spec 003](../003-bibliographic-reconciliation/quickstart.md). Les scénarios 1 à 3 tournent sans réseau.

## 1. Fiche BnF (US1, US2)

Catalogue `stub`. Analyser une photo, ouvrir un livre confirmé. Attendu :

1. la fiche se déplie sous la ligne ; genre, langue et résumé d'abord, l'édition ensuite, précédée de
   l'avertissement ;
2. un livre dont la notice du stub n'a ni prix ni résumé n'en montre aucune trace ;
3. les livres ambigus et inconnus ne s'ouvrent pas ;
4. fermer rend la liste à sa place ; deux fiches peuvent rester ouvertes.

```bash
curl -s localhost:3000/api/shelf-photos/$ID/books/0/details | jq
```

## 2. Notice allégée (FR-008)

Un livre du stub est confirmé sur une notice allégée. Première ouverture : `isComplete: true`, et une
ligne dans `full_records`. Vider la table, passer le catalogue en `offline`, redémarrer, rouvrir :
`isComplete: false`, statut du livre inchangé.

## 3. Sans clé Google (FR-016)

`GOOGLE_BOOKS_API_KEY` absente : `…/complement` répond 204, la fiche n'a pas de bloc.

## 4. Avec Google Books (US3), appels réels

Clé dans `.env`, catalogue `bnf`. Ouvrir un livre sans résumé BnF :

1. la fiche BnF s'affiche aussitôt, puis la ligne d'attente, puis le bloc, son logo et son lien ;
2. refermer, couper l'accès à Google, rouvrir : pas de bloc, pas d'erreur ;
3. chercher une phrase du résumé dans un `pg_dump` et dans les logs : aucun résultat (SC-005).

## 5. À la main, avant de déclarer la feature finie

- SC-001 : refaire la mesure de [research § 1](research.md) avec l'extraction livrée.
- SC-004 : contrôler 40 blocs Google, moins de 5 % d'un autre livre.
- En production : rouvrir dix fois « Paroles » de Prévert ; le résumé vient à chaque fois (research § 7).
- iPhone : le texte lu ne saute pas à l'arrivée du bloc ; 360 px, texte à 200 %, clair et sombre.
