# Deux appareils peuvent échapper à un retrait d'accès

Ouverte par la revue de la PR #139 (spec 005, connexion côté API).

## Constat

- **« Déconnecter tous les appareils » laisse passer une connexion.** `SignOutUseCase` efface les connexions en cours et les
  sessions, mais `CompleteSignInUseCase` a déjà consommé la connexion dont Google vérifie le retour à cet instant : sa session
  s'ouvre juste après. La fenêtre dure le temps de l'appel à Google, dix secondes au plus.
- **Un compte retiré puis remis rouvre un appareil resté muet.** L'API ne supprime la session d'un compte retiré que lorsque
  l'appareil se présente. S'il ne l'a pas fait pendant le retrait, sa session redevient valable quand le compte revient,
  jusqu'à son expiration (180 jours sans usage).

## Pourquoi on a reporté

Dans le premier cas, il faut un compte autorisé, qui pourrait se reconnecter juste après. Dans le second, `infra/README.md`
dit de tout déconnecter avant de remettre un compte. Il n'y a aujourd'hui qu'un propriétaire, qui fait lui-même ces deux
gestes ([research §4](../../specs/005-authentication/research.md)).

## Ce qu'il faudrait faire

- Garder en base l'instant de la dernière déconnexion générale, et refuser d'ouvrir une session à une connexion commencée avant.
- Supprimer les sessions d'un compte au moment de son retrait. La base ne sait pas à quel compte appartient une session, par
  choix (research §4) : le plus simple est de tout déconnecter dès que la liste des comptes change.

## À reprendre quand

Un compte est accordé à une personne à qui on pourrait vouloir le retirer, ou la liste des comptes se modifie depuis
l'application.
