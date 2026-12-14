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
| [`analyses-sans-delai.md`](analyses-sans-delai.md) | L'appel au scanner n'a pas de délai propre, et une base qui rejette `markCompleted` verrouille l'envoi |
| [`reponses-http-non-reconstruites.md`](reponses-http-non-reconstruites.md) | Trois routes de l'API renvoient le DTO du use case tel quel |
| [`type-de-photo-declare-non-verifie.md`](type-de-photo-declare-non-verifie.md) | Le type d'une photo envoyée est cru sur parole |
| [`cablage-du-module-non-teste.md`](cablage-du-module-non-teste.md) | L'enregistrement du contrôleur dans le module de production n'est pas testé |
| [`photo-orpheline-apres-vignette.md`](photo-orpheline-apres-vignette.md) | Une écriture qui échoue en cours d'envoi laisse la photo, voire la vignette, sans ligne en base |
| [`verifications-hors-ci.md`](verifications-hors-ci.md) | T076 (iPhone) et `X-Forwarded-For` sur une révision déployée |
