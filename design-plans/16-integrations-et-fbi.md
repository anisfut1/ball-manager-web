# Plan 16 : Intégrations et FBI, plus simples, avec des boutons qui disent vrai

Dépôts : `ball-manager-back` (344f222 et suivants), `ball-manager-web` (38cf843), `ball-manager-app` (7a8fed3). Statut : **à valider par Rida, rien n'est codé.** Maquettes envoyées avec ce plan.

**Demande de Rida : on garde tous les boutons.** « Quand le worker fonctionnera, ils reprendront leur fonction. »

## Constat

1. **La page FBI met les outils de dépannage au premier plan**, alors que tout est automatique. Elle ne dit pas si l'ordinateur du club, qui fait le travail, est en marche.
2. **Un bouton répond faux.** « Lancer les opérations FBI en attente » affiche « Rien en attente » dès que l'ordinateur du club tient la connexion, même si des demandes attendent (`integrations/routes.ts`, `fbiPausedUntil`).
3. **Trois actions contournent l'ordinateur du club.** « Tester la connexion », « Vérifier toutes les dérogations » et « Vérifier sur FBI » (fiche d'un match) se connectent à FBI depuis le serveur, même quand l'ordinateur est connecté. Or une seconde connexion fait tomber la sienne (`fbi-write-routing.ts`), et FBI a coupé l'adresse de Railway le 23 décembre après une seule tentative (`docs/RAILWAY.md`). L'envoi d'une dérogation, lui, passe déjà par l'ordinateur du club.

## Design decision

### Lot 1, API : les boutons passent par l'ordinateur du club

| Bouton | Ordinateur du club en marche | Éteint |
| --- | --- | --- |
| Tester la connexion | Il fait le test à son prochain passage | La demande attend |
| Comparer le calendrier | Il compare à son prochain passage | La demande attend |
| Vérifier les dérogations (toutes, ou une seule) | Il vérifie à son prochain passage | La demande attend |
| Lancer les opérations en attente | « L'ordinateur du club s'en charge, 3 demandes en attente » | « 3 demandes attendent l'ordinateur du club » |
| Lire les documents téléchargés | Fait par l'API, tout de suite, dans les deux cas | Pareil |

- Le délai annoncé est honnête : jusqu'à 15 minutes, l'intervalle de passage de l'ordinateur du club.
- **Conséquence à valider : ordinateur éteint, ces boutons n'essaient plus depuis le serveur.** La demande attend. C'est ce qui protège votre accès FBI.
- **L'envoi d'une dérogation et la réponse à une dérogation ne changent pas**, y compris leur secours depuis le serveur. Le passage automatique de GitHub non plus.
- **Secours inchangé** : quand l'ordinateur est éteint, le passage automatique de GitHub (toutes les 5 à 13 heures en pratique) peut encore traiter une demande en attente depuis le serveur, comme aujourd'hui.
- **Limite du test** : l'ordinateur du club vérifie sa connexion déjà ouverte, pas un mot de passe tout juste changé (`ops/fbi-local-worker/run.ts`, `test_connection`). Après un changement d'identifiants, la page dira donc : « Redémarrez le programme de l'ordinateur du club pour utiliser ces identifiants. »
- Le mécanisme existe déjà (`queueFbiJobForLocalWorker`) : pas de migration.

### Lot 2, site

- **Intégrations** : deux cartes, FFBB et FBI. La carte e-Marque rejoint FBI, d'où viennent les feuilles.
- **Page FBI**, dans l'ordre : état de la connexion ; ordinateur du club (même état que dans Synchronisation) ; ce qui se fait tout seul, avec un lien vers le résultat ; identifiants, repliés ; « Lancer une action maintenant », replié, avec **les cinq boutons**.
- Les groupes s'ouvrent d'eux-mêmes quand c'est utile : identifiants si FBI n'est pas configuré ou les refuse ; actions si FBI est en erreur, avec la dernière erreur affichée en haut.
- Une action mise en attente s'affiche comme une information, pas comme une erreur.

### Lot 3, app

Mêmes blocs, mêmes mots, sur l'écran Intégrations.

## Changes

1. Tests d'abord dans chaque lot : ordinateur en marche ou éteint, demande déjà en attente (pas de doublon), aucun appel réseau à FBI depuis ces routes, envoi d'une dérogation inchangé.
2. API : `integrations/routes.ts`, `matches/routes.ts` (vérification d'un match), `docs/FBI.md`.
3. Site : `integrations/page.tsx`, `integrations/fbi/page.tsx`, boutons existants.
4. App : `admin/integrations.tsx`.

## Scope

- Exclude : programme de l'ordinateur du club ; envoi des dérogations ; réglage « Récupération automatique e-Marque », toujours affiché mais changé par l'équipe Ball Manager

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les trois dépôts ; captures comparées aux maquettes
- Aucun test de ma part contre le vrai FBI. Manuel, par Rida : ordinateur du club allumé, « Tester la connexion », résultat visible en 15 minutes au plus

## Livraison

Trois PR, dans l'ordre API, site, app. La version actuelle de l'app affichera « demande mise en attente » en rouge jusqu'à sa mise à jour : le message sera juste, seule la couleur est trompeuse.

## Stop conditions

- S'arrêter si l'envoi ou la réponse à une dérogation change.
- S'arrêter si l'ordinateur du club doit être mis à jour.
