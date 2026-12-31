# Plan 29 : Tables de marque, voir ce qui manque et n'oublier aucun match

Dépôts : `ball-manager-back` (b764a2f), `ball-manager-web` (76098cd), `ball-manager-app` (f00de82). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

Espace club, espace public et app. Constats lus dans le code.

## Lot 1, en premier : les deux erreurs

### Matchs en semaine

**Aujourd'hui** : la page demande du samedi au dimanche. Un match à domicile du mercredi n'y est jamais, alors que l'alerte « table incomplète » y renvoie.

**Ensuite** : une semaine va du lundi au dimanche. L'espace club et l'espace public sont corrigés tout de suite ; l'app à sa prochaine version.

### Matchs annulés, reportés ou forfaits

**Aujourd'hui** : affichés comme des matchs normaux, à pourvoir ; ils rendent des personnes indisponibles et comptent au classement.

**Ensuite** :

- Marqués « Annulé », « Reporté » ou « Forfait », heure barrée, sans poste à pourvoir. Les personnes prévues restent visibles et un responsable peut les retirer.
- On ne peut plus y désigner personne : « Ce match n'est plus programmé. »
- Ils ne créent plus ni conflit, ni indisponibilité, ni table au classement.
- Match reporté puis reprogrammé : les personnes désignées le restent, et leurs conflits sont recalculés à la nouvelle date.
- L'app déjà installée ne les reçoit plus du tout.

## Lot 2 : la page

- **Une ligne par match** : heure, équipe, adversaire, « 2 à pourvoir » et les postes qui manquent, « Complet » ou « Conflit ». Toucher la ligne ouvre les quatre postes actuels.
- **Une ligne par semaine** : la semaine en cours ouverte, les suivantes réduites avec leur nombre de postes à pourvoir. Six semaines à la fois, « Voir plus loin » et « Semaines passées ».
- **Filtres** avec leur nombre : À pourvoir et Conflits pour un responsable, Postes libres pour les autres.
- **« Mes tables »** en haut, dans l'espace public et l'app : poste, date, heure, équipe et gymnase de mes prochaines tables. Rien si je n'en ai pas.
- Après une désignation, la page garde ce qui est ouvert et sa position.
- Noms de clubs et de gymnases sans capitales.

## Lot 3 : savoir quand venir

- Notification : « Tu es marqueur samedi 2 janvier à 14:00, U13 (F) contre Agde Basket, Gymnase Démo. » Même précision quand on est retiré, et pour les responsables quand un poste se libère. Elle ouvre la page sur ce match.
- **Un coach est pris pendant le match de l'équipe qu'il coache** : « Coache U13 (F) à 14:00 ». Il passe dans « Indisponibles » ; « Choisir quand même » reste possible, comme pour un joueur dont l'équipe joue. Une table déjà donnée dans ce cas s'affiche en conflit : rien n'est retiré.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| Semaine précédente, suivante, « Ce week-end » | Toutes dans la page ; « Semaines passées », « Voir plus loin » |
| Lien vers un week-end (`?weekend=`) | Ouvre cette semaine |
| Matchs, postes, affectés, à attribuer, conflits, barre de progression | « 6 matchs · 11 postes remplis sur 19 », « 8 à pourvoir », « 1 conflit » ; la barre est remplacée par ces chiffres |
| Équipe, adversaire, date, heure, gymnase | Identiques ; « Domicile » n'est plus répété, tous le sont |
| Les quatre postes, photo, nom, équipe, motif du conflit | Dans la ligne ouverte |
| Choisir, Modifier, Choisir un remplaçant, Retirer avec confirmation | Identiques |
| Se positionner, se retirer, « Me positionner quand même » | Identiques ; dans l'app, un coach garde « Désigner » et « Me positionner » |
| « Pas besoin d'arbitre » | Identique |
| Suggestions : Recommandés, Potentiellement disponibles, Indisponibles, recherche | Identiques |
| Classement, Accès publics, « Ce n'est pas moi » | Identiques |
| Classement visible sans être identifié | Identique |

Un test par ligne, passé d'abord sur les écrans actuels.

## API

- `GET …/table-assignments` (club et public) : `calledOff=true` ajoute les matchs annulés, reportés et forfaits, avec `match.status`. Sans ce paramètre ils sont absents.
- `PUT …/table-assignments/:role` et suggestions : `409 MATCH_CALLED_OFF`. Le retrait reste permis.
- Classement et contexte de conflits : ces matchs sont ignorés.
- Équipes coachées dans les conflits, même code `MATCH_CONFLICT`.
- Aucune migration, aucune route nouvelle.

## Changes

1. API : `modules/tables` (`shared.ts`, `load-suggestion-data.ts`, `leaderboard.ts`), `push/hooks.ts`, tests, `docs/TABLE_ASSIGNMENTS.md`.
2. Site : `lib/timezone.ts`, `TablesBoard`, `BoardView`, une ligne de match commune aux deux espaces, `docs/FONCTIONNALITES.md`.
3. App : `tables/index.tsx`, `lib/weekend.ts`.

Ordre : API, site, app.

## Hors de ce plan

- Remplir les tables automatiquement : le club choisit toujours.
- Plusieurs enfants sur un même téléphone : la personne ouverte se positionne, comme aujourd'hui.
- Les horaires des rappels déjà envoyés la veille et le jour même.

## Validation

- Responsable, admin, coach, joueur ; match en semaine, reporté puis reprogrammé, sans heure, changement d'heure.
- 320, 390, 768 et 1 280 px ; clavier et lecteur d'écran.
- Aucune vraie notification envoyée.

## Stop conditions

- Une désignation existante serait supprimée ou modifiée.
- Un joueur verrait plus d'informations sur les autres qu'aujourd'hui.

## Maquettes

Envoyées au club le 25/12/2026, données fictives : responsable et joueur sur téléphone, responsable sur ordinateur, coach et joueur dans l'app. Sur l'exemple, téléphone du responsable, la page passe de 3 600 à 1 600 pixels en montrant un match et trois semaines de plus.
