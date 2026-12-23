# Une base qui rejette le résultat d'une analyse verrouille l'envoi

Ouverte par la revue de la PR #82 (spec 002, historique des envois). Le nom du fichier vient d'un
second constat, réglé depuis : l'appel au scanner n'avait pas de délai, il est maintenant abandonné
après 90 s (`DEFAULT_SCAN_TIMEOUT_MS`).

## Constat

Si `markCompleted` **rejette** (base indisponible à cet instant), `recorded = true` est déjà posé
dans `ScanStoredShelfPhotoUseCase`, le `finally` ne ferme rien : les livres payés sont perdus et
l'envoi reste `SCAN_IN_PROGRESS` jusqu'à la fin du bail (`ATTEMPT_LEASE_MS`, 5 min).

## Pourquoi on a reporté

Avec un propriétaire unique et 20 à 200 photos par mois, ce cas est rare, et le coût d'un appel de
trop est de l'ordre du centime.

## Ce qu'il faudrait faire

Décider ce que le use case fait des livres déjà payés quand `markCompleted` rejette. C'est un échec
que le port ne nomme pas (ADR 0013) : le nommer demande un ADR.

## À reprendre quand

Un envoi reste bloqué en `SCAN_IN_PROGRESS` dans les logs, ou le trafic dépasse l'usage personnel.
