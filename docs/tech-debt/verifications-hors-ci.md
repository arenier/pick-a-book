# Vérifications que la CI ne peut pas faire

Ouverte par la revue de la PR #82 (spec 002, historique des envois). Aucune ne bloque le merge :
elles demandent un matériel, un déploiement ou des données de production que la session de
développement n'a pas.

## T076 — vignette d'une photo HEIC portrait sur iPhone

Sur Safari (iOS), une photo portrait en HEIC doit produire une vignette **droite** : l'orientation
EXIF est appliquée par `createImageBitmap` (research.md §5), et l'historique l'affiche. Non vérifiée
sur un vrai iPhone ; Chromium sur ordinateur ne sait pas lire le HEIC, et la photo part alors sans
vignette (scénario 7 du quickstart, qui, lui, est passé).

**À faire** : envoyer une photo portrait depuis un iPhone, ouvrir `#/historique`, constater que la
vignette est droite. Cocher T076 dans `specs/002-upload-history/tasks.md`.

## `X-Forwarded-For` forgé sur une révision déployée

La limite de requêtes compte la source par le **dernier** élément de `X-Forwarded-For`
(`trust proxy` = 1, `apps/api/src/http/http-boundary.ts`) : Cloud Run y ajoute l'adresse qu'il a
vue, qu'un client ne peut pas forger. La spec `throttling.http.spec.ts` le prouve contre Express
seul, pas contre le front de Cloud Run.

**À faire** : sur la révision déployée, envoyer 11 `POST /shelf-photos/{id}/scan` avec un
`X-Forwarded-For` différent à chaque requête ; la 11ᵉ doit répondre 429 — `trust proxy` compte la
source réelle, pas celle qu'on écrit. Noter le résultat dans `specs/002-upload-history/research.md`
§9.

## Une page de la BnF plus courte que son annonce

Une page SRU qui ne contient pas le nombre de notices annoncé, borné par le nombre demandé, est refusée
(`wholePageOf`, `sru-response.ts`) : lue telle quelle, elle prouverait une absence. Les 25 réponses
enregistrées respectent cette égalité. Si la BnF annonçait durablement plus de notices qu'elle n'en
rend pour une requête, le livre resterait « non vérifié » à chaque relance. Ouverte par la revue de la
PR #103 (spec 003).

**À faire** : en production, chercher dans `reconciliation_attempts` un livre dont plusieurs tentatives
finissent en `invalid_response`, et rejouer sa requête. Si la BnF annonce bien trop, ne refuser que la
page vide, ou lue comme une preuve d'absence.

## Le retour arrière en production, jamais joué

`infra/README.md` (« Revenir en arrière ») décrit deux chemins : renvoyer le trafic de l'API vers une
révision précédente, ou redéployer un commit plus ancien par le workflow **Deploy**. Aucun n'a été joué
contre la production. Le reste du workflow l'a été le 2026-12-24 : déploiement complet, refus d'une autre
branche par Google, échec sur le verrou de l'état (résultats dans l'issue #95).

**À faire** : jouer une fois le retour du trafic, vérifier que l'API répond, puis redéployer et vérifier
que la nouvelle révision reprend le trafic. Suivi par l'issue #32.

## À reprendre quand

Le prochain déploiement par la CI est fait, pour le retour arrière : la production a alors deux révisions
qu'elle a publiées.

La première révision de production porte la spec 002 (prérequis de déploiement : #68) ; pour la page de la
BnF, quand elle porte la spec 003.
