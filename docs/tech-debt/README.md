# Dette technique

Les défauts **connus et acceptés** : fondés, mesurés, mais volontairement laissés hors d'une PR.
Une fiche par sujet, avec de quoi la reprendre sans relire la PR qui l'a ouverte.

| Objet | Où | Répond à |
|---|---|---|
| **Dette technique** | `docs/tech-debt/` | *Qu'est-ce qu'on sait qui cloche, et pourquoi on ne l'a pas réglé ?* Disparaît quand elle est payée. |
| **ADR** | `docs/adr/` | *Pourquoi* une décision transverse. Une dette qui exige une décision de ce niveau le dit, et ouvre un ADR. |

Une fiche dit : **le constat** (ce qui cloche, observé), **pourquoi on a reporté**, **ce qu'il
faudrait faire**, et **à quel signal la reprendre**. Une fiche se supprime dans la PR qui règle la
dette, jamais avant.

| Fiche | Sujet |
|---|---|
| [`analyses-sans-delai.md`](analyses-sans-delai.md) | Une base qui rejette `markCompleted` perd les livres payés et verrouille l'envoi 5 min |
| [`bucket-et-base-sans-delai.md`](bucket-et-base-sans-delai.md) | La lecture du bucket et la base n'ont pas de délai explicite, alors que le bail d'une analyse les couvre |
| [`tome-absent-de-la-page.md`](tome-absent-de-la-page.md) | Le tome lu, ou les homonymes d'un titre, peuvent manquer parmi les notices que rend la BnF |
| [`tome-perdu-quand-la-collection-est-numerotee.md`](tome-perdu-quand-la-collection-est-numerotee.md) | Une notice qui numérote son tome et sa collection perd son tome : deux tomes peuvent être réunis |
| [`non-trouves-par-une-autorite-en-panne.md`](non-trouves-par-une-autorite-en-panne.md) | Les « non trouvés » déjà enregistrés à cause d'une autorité de la BnF en panne restent définitifs |
| [`reponses-http-non-reconstruites.md`](reponses-http-non-reconstruites.md) | Trois routes de l'API renvoient le DTO du use case tel quel |
| [`type-de-photo-declare-non-verifie.md`](type-de-photo-declare-non-verifie.md) | Le type d'une photo envoyée est cru sur parole |
| [`photo-orpheline-apres-vignette.md`](photo-orpheline-apres-vignette.md) | Une écriture qui échoue en cours d'envoi laisse la photo, voire la vignette, sans ligne en base |
| [`hook-de-session-web-non-teste.md`](hook-de-session-web-non-teste.md) | Le hook de session web n'est couvert par aucun test ni par la CI |
| [`verifications-hors-ci.md`](verifications-hors-ci.md) | T076 et T047 (iPhone), `X-Forwarded-For` sur une révision déployée, page de la BnF plus courte que son annonce, Gemini sur le jeu de validation |
| [`plafond-bnf-par-instance.md`](plafond-bnf-par-instance.md) | Le plafond de 4 requêtes vers la BnF vaut par instance de l'API, et un 429 est retenté sans délai |
| [`reconciliations-simultanees-d-une-analyse.md`](reconciliations-simultanees-d-une-analyse.md) | Deux réconciliations simultanées de la même analyse posent deux fois les mêmes questions à la BnF |
| [`contrat-shelf-photos-par-appel-direct.md`](contrat-shelf-photos-par-appel-direct.md) | Une spec de `ShelfPhotosController` prouve le contrat en appelant ses méthodes, pas en HTTP |
| [`libelle-catalogue-sans-reponse.md`](libelle-catalogue-sans-reponse.md) | Le libellé « le catalogue n'a pas répondu » est provisoire, et sert aussi quand le réseau est coupé |
| [`appareils-qui-echappent-a-un-retrait.md`](appareils-qui-echappent-a-un-retrait.md) | Une connexion en train d'aboutir échappe à « tout déconnecter », et un compte retiré puis remis rouvre un appareil resté muet |
| [`code-de-google-dans-les-journaux.md`](code-de-google-dans-les-journaux.md) | Le code de connexion de Google, à usage unique, reste dans les journaux de Cloud Run |
| [`tests-de-debit-en-echec-sur-macos.md`](tests-de-debit-en-echec-sur-macos.md) | Deux fichiers de tests de l'API échouent sur macOS et passent en CI |
| [`photo-gardee-commune-aux-onglets.md`](photo-gardee-commune-aux-onglets.md) | Deux onglets qui gardent une photo pendant la connexion : la seconde écrase la première |
| [`routine-de-revue-chargee-par-la-pr.md`](routine-de-revue-chargee-par-la-pr.md) | La routine de revue charge d'elle-même le `CLAUDE.md` et les rules de la PR qu'elle relit |
| [`undici-force-pour-nx.md`](undici-force-pour-nx.md) | `undici` est forcé en 7.30.5 à la place de la version, vulnérable, que demande Nx |
| [`image-de-l-api-jamais-demarree-en-ci.md`](image-de-l-api-jamais-demarree-en-ci.md) | Aucun job de la CI ne démarre l'image de l'API : une dépendance qui y manque passe inaperçue |
| [`minimatch-vulnerable-sous-nx.md`](minimatch-vulnerable-sous-nx.md) | Nx demande une version de `minimatch` qui a deux avis ouverts, sans effet sur nos propres motifs |
