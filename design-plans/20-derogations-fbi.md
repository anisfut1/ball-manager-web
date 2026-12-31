# Plan 20 : Dérogations FBI, répondre d'un coup d'œil et savoir si la réponse est partie

Dépôts : `ball-manager-back` (6b89adf), `ball-manager-web` (96ed35b), `ball-manager-app` (3cc8c36). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

## Constat

1. **Une réponse mise en attente disparaît de l'écran.** Quand l'ordinateur du club doit l'envoyer, la page dit « Une notification donnera le résultat ». Or `processDerogationWriteJob` ne prévient que pour une création, jamais pour une réponse. Au rechargement, la page affiche de nouveau « Action requise », avec Accepter et Refuser, comme si rien n'avait été fait.
2. **Un échec définitif n'est montré nulle part.** Après 24 h sans FBI, « Réponse NON envoyée… » est rangé dans `fbi_jobs.result`, que personne ne lit. Le club croit avoir répondu.
3. **L'alerte de conflit ne regarde pas le gymnase.** Deux matchs à domicile à la même heure dans deux gymnases différents sont signalés en conflit (`findScheduleConflict`), alors qu'Anomalies compare les salles.
4. **« Vérifier sur FBI » ne vérifie pas** : le bouton ouvre Intégrations, où il faut trouver un second bouton. La date de dernière vérification n'est visible que dans le détail de chaque demande.
5. **Tout a le même poids** : chaque match prend une grande carte, réglé ou non, et une demande répète trois fois la même information.

Lu dans le code, pas constaté en production.

## Design decision

### L'ordinateur du club est une solution temporaire (demande du club, 25/12/2026)

- **Aucun bouton ne disparaît**, sur le site ni dans l'app : « Vérifier sur FBI », Accepter, Refuser, filtres.
- Les écrans ne supposent jamais que l'ordinateur du club existe. Si l'API répond tout de suite, le résultat s'affiche tout de suite, comme aujourd'hui. Le suivi « en attente » n'apparaît que si un envoi est réellement en file.
- Le jour où FBI sera de nouveau joignable directement, rien à changer dans le site ni dans l'app.
- « Vérifier sur FBI » : une demande mise en file est une information, pas une erreur, comme dans Intégrations.

### Lot 1, API

- `GET …/derogations` (club et lien personnel) ajoute à chaque dérogation `response` : décision, date, et état `waiting` ou `failed` avec son message, lu dans le dernier envoi `respond_derogation`. Rien si la réponse est passée : FBI fait foi. Ajoute aussi la salle du match, et celle du match en conflit.
- Une réponse envoyée après coup prévient les mêmes personnes qu'une création, avec un texte de réponse (« Réponse envoyée » ou « Réponse non envoyée »).
- Conflit : ignoré seulement si les deux salles sont connues et différentes, en tenant compte de la salle demandée. Au moindre doute, l'alerte reste.
- Aucun changement dans l'envoi à FBI.

### Lot 2, site

- **À répondre** : horaire officiel et horaire demandé côte à côte, motif, conflit visible sans rien ouvrir, puis Accepter et Refuser avec la confirmation actuelle.
- **Réponse en attente** : « Vous avez accepté, il y a 12 min. Envoi à FBI en attente », au-dessus d'Accepter et Refuser, qui restent affichés mais grisés : l'API refuse déjà un second envoi pour le même match. **Échec** : le message, et les boutons redeviennent actifs.
- **En attente d'une réponse** et **Terminées** : l'horaire officiel, la phrase qui dit où en est le match, puis l'historique, visible sans rien ouvrir comme aujourd'hui. Chaque dérogation s'ouvre sur tous ses détails.
- **Filtres : les deux rangées actuelles, à l'identique** (« À venir », « Archives (matchs passés) » ; « Tous les matchs », « Conflits », puis les états de FBI). Les trois groupes s'appliquent au résultat du filtre.
- « Vérifier sur FBI » lance la vérification depuis la page ; « Dernière vérification il y a… » en haut.
- La même liste sert à la page publique du coordinateur : elle change aussi.

### Lot 3, app

- Mêmes groupes, mêmes informations, même état de la réponse. Les deux rangées de filtres restent à l'identique, et le tableau ci-dessous vaut aussi pour l'app. « Vérifier toutes les dérogations » reste dans Intégrations, où il est déjà : cet écran ne l'a jamais eu.

### Rien ne disparaît : relevé de la page actuelle, élément par élément

| Aujourd'hui | Ensuite |
|---|---|
| Filtre « À venir » / « Archives (matchs passés) », avec leurs nombres | Identique |
| Filtres « Tous les matchs », « Conflits » et états FBI, avec leurs nombres | Identiques |
| « Vérifier sur FBI » | Gardé, et il agit depuis la page |
| Avertissement « action réelle, jamais annulable » | Gardé en haut de la page et dans la confirmation |
| Rencontre, équipe (sinon catégorie), adversaire | Gardés |
| Badge « Action requise » | Gardé |
| Horaire officiel complet, avec l'année ; badge « À venir » ou « Match passé » | Gardés |
| Phrase de situation (en cours, acceptée, refusée, plus rien en attente) | Gardée |
| Historique : état, « Horaire retenu », « Remplacée le », changement, dépôt, demandeur, motif | Gardé, visible sans clic |
| Conflit : équipe, rencontre, adversaire, date, début et fin du créneau | Gardé, plus le gymnase, visible sans clic |
| Accepter / Refuser, motif obligatoire, confirmation | Inchangés ; grisés seulement pendant un envoi en attente |
| Détails : état, demandeur, dépôt, changements, rencontre du, motif, dernière vérification | Gardés ; ouverts d'office si une réponse est attendue, comme aujourd'hui |
| Réponse de l'adversaire : adversaire, date, acceptation, motif de refus | Gardée dans les détails |
| Détail non récupéré sur FBI ; changement non précisé | Toujours signalés |
| Demande à répondre sur un match passé | Toujours dans « À venir », jamais archivée |
| Lien vers le match sur le titre | Gardé, plus un bouton « Ouvrir le match » |

Un test par ligne de ce tableau, écrit **avant** de toucher à l'écran et passé sur la page actuelle quand l'élément existe déjà.

## Changes

1. Tests d'abord : réponse en attente, échouée, passée, puis nouvel essai ; notification ; un autre club ; réponse immédiate de FBI, sans file d'attente ; conflit même salle, autre salle, salle inconnue, salle demandée ; filtres, groupes, historique, erreurs à l'écran.
2. API : `derogations/list.ts`, `schedule-conflict.ts`, `process-derogation-write.ts`, `push/hooks.ts`, contrat et docs. **Aucune migration.**
3. Site : `DerogationsList.tsx`, `admin/derogations/page.tsx`. App : `features/derogations/Official.tsx`.

## Scope

- Exclude : l'envoi à FBI ; la création d'une dérogation ; les demandes internes des coachs ; la carte de dérogation sur la fiche d'un match

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les trois dépôts ; captures comparées aux maquettes, à 1280 et 390 px
- **Aucun essai contre le vrai FBI** : tout est vérifié avec un faux
- Manuel, par le club : lire la page ; à la prochaine vraie demande, vérifier l'état de la réponse

## Livraison

Trois PR, dans l'ordre API, site, app. L'app à sa prochaine version.

## Stop conditions

- S'arrêter si une modification touche à l'envoi vers FBI.
- S'arrêter si une migration devient nécessaire.
