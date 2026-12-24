# Research : enrichissement bibliographique des livres confirmés

Mesures du 24/12/2026 : 100 livres du jeu de référence (un sur cinq environ, auteur connu), réconciliés
par le code de `libs/bibliography` contre la BnF, sans rien conserver. 84 sont confirmés.

## 1. Ce que portent vraiment les notices retenues

| Donnée | Zone UNIMARC | Livres, sur 81 notices complètes |
|---|---|---:|
| Éditeur | `210$c`, sinon `214$c` | 81 |
| Année | `210$d`, sinon `214$d` | 81 |
| Pages | `215$a` | 80 |
| Format | `215$d` | 80 |
| ISBN | `010$a`, sinon `073$a` | 72 |
| Prix | `010$d` | 73, dont environ un tiers en **francs** |
| Collection, numéro | `225$a`, `225$v` | 45 |
| Cadre de classement (genre) | `686$a` | 71, dont **49 seulement avec un libellé officiel** (§ 5) |
| Langue, langue d'origine | `101$a`, `101$c` | 81, 29 |
| Titre d'origine | `454$t` | 27 |
| Résumé | `330$a`, source en `330$2` | 16 : 9 d'Electre, 7 de l'éditeur |
| Couverture | `856$b` « Première de couverture » | 13 |

Éditeur, année et pages ensemble : 80 sur 84 livres confirmés, soit 95 % avant toute complétion. SC-001
est tenable, sans marge ; la mesure ci-dessous, complétion (§ 3) comprise, le confirme.

### Mesure de SC-001 avec l'extraction livrée (24/12/2026)

La fiche rendue par `GetBookDetailsUseCase`, complétion comprise, sur 200 livres du jeu de référence à
l'auteur connu, en deux tirages de 100 sans livre commun. 169 sont confirmés.

| Critère | Livres confirmés | Part | Seuil |
|---|---:|---:|---:|
| Éditeur, année et pages | 164 sur 169 | 97,0 % | 95 % |
| Prix | 153 sur 169 | 90,5 % | 80 % |

**SC-001 est tenu**, de peu pour le premier critère, et grâce à deux corrections faites ici : trois
notices écrivent « 1 volume/475 pages », une autre « In-16, 159 p. », que l'extraction ne lisait pas.
Sans elles, ce serait 160 livres sur 169, soit 94,7 %.

- Éditeur et année sont toujours là. Aux cinq livres restants, il ne manque que les pages : notice sans
  pagination, livre non paginé, ou un compte par volume.
- 50 des 153 prix sont en francs : le prix neuf de l'époque, affiché tel qu'imprimé.
- Quatre notices allégées ont été complétées, sans échec.

## 2. Extraire à la lecture, ne pas stocker les champs

**Décision** : les champs de la fiche sont lus dans la notice brute conservée (`raw`) à chaque
ouverture. Aucune table de champs extraits.

**Raison** : la notice est déjà en base (spec 003, FR-012) et la lire prend moins d'une milliseconde.
Une seconde copie devrait être reconstruite à chaque correction de l'extraction ; ici, une correction
profite aussitôt aux envois passés (US4), sans rattrapage.

**Écarté** : des colonnes par champ. À reprendre quand `curation` devra filtrer sur ces champs en base.

## 3. Notices allégées : 3 livres sur 84

**Décision** : à l'ouverture d'une fiche dont la notice est au format `dublin-core`, l'API demande la
notice complète par son ARK, la conserve dans une table à part, `full_records`, et la relit ensuite.

- Requête vérifiée : `bib.persistentid any "ark:/12148/…"`, `unimarcXchange`, une notice.
- **La tentative n'est pas modifiée** : elle dit sur quoi le verdict s'est fondé (spec 003, FR-016).
- Clé : l'ARK, partagé par tous les livres qui le retiennent. Deux ouvertures simultanées écrivent la
  même notice : `on conflict do nothing`.
- Délai de **4 s**, sans nouvelle tentative : l'utilisateur attend. Un échec rend la fiche incomplète,
  jamais une erreur. L'appel compte dans les 4 requêtes simultanées vers la BnF, donc partage les
  emplacements (`RequestSlots`) de la réconciliation.

**Écarté** : compléter dès la réconciliation (allonge SC-003 pour 4 % des livres) ; un rattrapage
périodique (aucun ordonnanceur, et des appels pour des fiches jamais ouvertes).

## 4. Lire des valeurs écrites par des humains

| Donnée | Vu | Règle |
|---|---|---|
| Année | `DL 2010`, `impr. 2007`, `cop. 1975`, `01/10/2026` | Le premier nombre de quatre chiffres entre 1400 et 2100 |
| Pages | `1 vol. (557 p.)`, `XIII-386 p.`, `1 volume/475 pages`, `In-8° (21 cm), 379 p.`, `In-16, 159 p.` | Le nombre en chiffres arabes juste avant ` p.` ou ` pages` ; plusieurs, ou un par volume (`473 + 494 p.`, `861/679 pages`) : omis |
| Format | `21 cm`, `18 x 20 cm` | Tel quel, s'il finit par `cm` |
| Prix | `16,95 EUR`, `42 F`, `75 fr.`, `Prix : 95 F : 14,50 EUR` | Montant et devise (`EUR` ou `FRF`) ; les deux : l'euro, c'est le même prix ; deux montants d'une même devise : omis |
| Titre et langue d'origine | un par œuvre dans un recueil | Un seul distinct : affiché ; plusieurs : omis |
| ISBN | un ou plusieurs | Un seul distinct : affiché ; plusieurs : omis |

Une valeur que la règle ne reconnaît pas est omise (spec, Edge Cases). Les cas ci-dessus sont les
premiers tests.

Des sous-zones qui se qualifient l'une l'autre (collection et numéro, résumé et source) se lisent dans une
même zone. L'année fait exception : la notice la met parfois dans une autre zone que l'éditeur.

**Le prix en francs reste en francs** (« 42 F ») : le convertir serait déjà une estimation (FR-005). C'est
vrai aussi des anciens francs : une édition de 1955 à « 900 fr. » donne 900 F, le prix imprimé.

## 5. Genre : 58 % des livres, pas 85 %

**Décision** : n'afficher que les codes de la table officielle
[« Cadre de classement – Livres »](https://www.bnf.fr/sites/default/files/2018-11/intermarc_ref_cdc_livres.pdf)
(BnF, janvier 2008), qui est celle de la *Bibliographie nationale française*. Les autres sont omis.

L'ADR 0014 compte 85 % de notices **avec un code**. Mais un tiers de ces codes (`823`, `83`, `33`,
`84`…) datent d'un classement antérieur, absent de cette table. Sur l'échantillon, `823` et `83`
couvrent aussi bien Queffélec que Goscinny ou des albums jeunesse : aucun libellé n'est sûr.

L'API rend le code, l'écran le traduit (ADR 0011). Les libellés français sont ceux de la BnF.

**Écarté** : la table « Imprimés numérisés », qui classe autre chose et contredit la première (`800`).

## 6. Droits sur les données de la BnF

- **Notice, résumé compris** : les
  [conditions du catalogue](https://catalogue.bnf.fr/conditions.do) mettent « l'ensemble des notices »
  sous Licence Ouverte. Deux exceptions sont listées (autorités Dewey, documents sonores), pas les
  résumés. **Décision** : le résumé s'affiche avec sa source (`330$2`), « Electre » ou « éditeur ».
  Réserve : un résumé d'Electre est l'œuvre d'un tiers, et la page ne le dit pas expressément.
- **Couverture** : ce n'est pas la notice, et aucune page lue n'en donne les conditions. Son adresse
  n'est pas documentée non plus. **Décision** : la fiche n'affiche pas les couvertures de la BnF. Seules
  13 notices sur 81 en signalent une.
- **Attribution** : les conditions demandent la source et la date de dernière mise à jour de la notice,
  soit `801$c` en UNIMARC. C'est elle que la fiche affiche, pas notre date de consultation (FR-006
  amendée) : elle est dans la notice, donc rien à stocker de plus.

## 7. Google Books

- **Conditions** (lues le 23/12/2026) : pas de copie permanente, pas de modification, logo et lien
  exigés. D'où FR-010 à FR-013.
- **Requête** : texte libre, titre et premier auteur principal de la notice (la recherche par champ
  est en panne, ADR 0014), 20 volumes, champs demandés réduits à ce qui s'affiche.
- **20 volumes, pas 5** : en production, le 24/12/2026, « Paroles » de Prévert n'a eu son résumé qu'une
  fois sur onze, sans erreur dans les logs, alors que le même appel lancé d'un poste en France le trouvait
  dix fois sur dix, au troisième rang. `country` n'y change rien. Google semble classer autrement selon le
  serveur qui demande ; la liste reçue par la production n'a pas été vue. Avec 20 volumes déployés, le même
  jour, le résumé vient dix fois sur dix. D'un poste en France, 42
  livres du jeu de référence sans résumé de la BnF : 33 en reçoivent un, tous du bon titre et du bon
  auteur, autant avec 5 volumes qu'avec 20. Le gain attendu est donc en production seulement.
- **80 caractères au moins** : le premier volume de « L'étranger » porte pour tout résumé une étiquette de
  39 caractères. Un vrai résumé court (91 caractères vus pour « Manon Lescaut ») reste accepté.
- **Clé dans l'en-tête `X-Goog-Api-Key`**, vérifié : l'API la lit. Jamais dans l'URL
  (`sensitive-data.md`). La variable `GOOGLE_BOOKS_API_KEY` est **facultative** : absente, aucun appel
  (FR-016). Elle entre dans `SENSITIVE_KEYS`.
- **Correspondance** : c'est le volume de Google qui tient lieu de lecture, et la notice BnF de catalogue.
  Google écrit ses titres aussi librement qu'une tranche (« Percy Jackson - Tome 2 - La mer des monstres ») ;
  seule la notice dit ce qui est une série ou un numéro. `matchBook` juge chaque volume seul, et seul un
  verdict `confirmed` compte. Personne ne vérifie ensuite, donc un volume est aussi écarté si :
  - son premier auteur n'est pas un auteur principal de la notice (une adaptation cite l'auteur d'origine
    après le sien) ; une notice sans auteur principal n'a pas de complément ;
  - il annonce un autre tome, dans son titre ou son sous-titre, ou n'en annonce aucun quand seul le numéro
    distingue les tomes (« Éternels ») ;
  - il est seul, ou la notice est seule, à être une intégrale, une adaptation ou une étude, ou à porter
    ces années-là (« Journal, 1931-1934 »).
- **Pays** : `country` n'est pas documenté pour `volumes.list` (description publique de l'API, lue le
  24/12/2026), donc pas envoyé. Si Google refuse les appels venus de Cloud Run, les logs disent `refused`.
- **Délai de 5 s** (SC-003), sans nouvelle tentative. Toute erreur, un 429 compris, donne « pas de
  complément ».
- **Rien n'est conservé** : réponse `Cache-Control: no-store`, aucun log du contenu, réponses de test
  écrites à la main avec un livre inventé.
- **Couverture** : chargée par le téléphone depuis Google, en `https`, sans en-tête `Referer`. Google
  voit donc l'adresse IP du téléphone ; la relayer par l'API en ferait une copie.
- **Quota** : à lire dans la console Google, une fois la clé créée ; les chiffres publics se
  contredisent (1 000 par jour, ou bien plus). Un appel par fiche ouverte reste sous 1 000.

### Contrôles de SC-004 et SC-005 (24/12/2026)

- **SC-004, tenu** : 40 blocs, aucun d'un autre livre. Le contrôle a été fait par Claude, pas par une
  personne : début et fin de chaque texte lus à côté de la notice BnF. Les réponses de Google venaient d'un
  poste en France, pas de la production.
- **Qualité des mêmes textes** : 38 utiles, un en espagnol, une citation de presse. En production, un texte en
  anglais déclaré français par Google et une ligne sur l'auteur ont aussi été vus. Laissé tel quel : rien ne
  dit que c'est fréquent. À reprendre si l'usage montre le contraire.
- **SC-005, tenu** : des extraits et des identifiants pris dans les blocs affichés en production ont été
  cherchés dans une sauvegarde de la base faite après leur affichage, et dans les logs du projet. Aucun
  trouvé, alors que l'envoi et les notices BnF y sont bien. Google répondant parfois un autre texte, la
  sauvegarde a aussi été fouillée pour ses adresses : aucune.
- **Écarté : préférer un texte d'au moins 200 caractères.** Essayé sur les 40 livres, il ne change aucun
  résumé : deux textes sont plus courts, et Google n'a rien de plus long pour ces livres.

## 8. Deux routes, pas une

**Décision** : `GET …/books/{position}/details` (BnF) et `GET …/books/{position}/complement` (Google).

**Raison** : la fiche BnF ne doit jamais attendre Google (FR-015, SC-002). Le front n'appelle la seconde
que si la première n'a pas de résumé ; l'API le revérifie (FR-010).

Un `GET` qui écrit une notice complétée reste idempotent : il remplit un cache.

## 9. Front

- La fiche vit dans la slice `reconciliation` : même ligne, même catalogue de textes.
- `@pick-a-book/shared-ui` gagne `DescriptionList`. `FallbackImage` affiche un indicateur en cas
  d'échec, ce que le brief refuse ici : la couverture du bloc Google est un petit composant de la slice
  qui se retire.
- Langues affichées par `Intl.DisplayNames`. La BnF code en ISO 639-2/B (`fre`, `ger`) : l'adapter
  traduit en codes courts, et une langue inconnue est omise.
- `lang` posé sur le résumé quand la langue est connue.
