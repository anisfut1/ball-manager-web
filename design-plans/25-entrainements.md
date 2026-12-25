# Plan 25 : Entraînements, quatre points qui gênent les coachs, et un graphique des présences

Dépôts : `ball-manager-back` (095d51e), `ball-manager-web` (8e75be8), `ball-manager-app` (04e557e). Statut : **à valider, avec ses maquettes.**

La page garde sa présentation, son ordre et tous ses boutons. Ce plan ajoute cinq choses, sur le site (espace public et espace club) et dans l'app. Constats lus dans le code.

## 1. Annuler une période

**Aujourd'hui** : chaque séance s'annule une par une, avec une notification à chaque fois.

**Ensuite** : « Annuler une période », sous le texte de « Prochaines séances ». Demande de Rida : une équipe, **ou tout le club**.

- Du, au (inclus), motif facultatif, puis les équipes à cocher, chacune avec son nombre de séances dans la période. L'équipe affichée est cochée d'avance ; « Tout cocher », puis décocher celles qui continuent (les seniors, par exemple).
- Équipes proposées : celles que la personne gère. Un admin a tout le club, un coach ses équipes. Une seule équipe gérée : pas de liste d'équipes, les séances concernées à la place.
- Le bouton rouge dit exactement ce qui sera fait : « Annuler 16 séances de 6 équipes ». Inactif s'il n'y a aucune séance.
- **Une seule notification par personne**, même si elle est dans plusieurs équipes : « Pas d'entraînement du 27 décembre au 10 janvier. » Une équipe sans séance annulée n'est pas prévenue.
- Les séances restent visibles, « Annulées », et se rétablissent une par une, comme aujourd'hui.
- Une séance déjà commencée ou déjà annulée n'est pas touchée.

## 2. Bien annoncer une annulation

| Aujourd'hui | Ensuite |
|---|---|
| « Une séance d'entraînement de ton équipe est annulée. » | « L'entraînement du mardi 29 décembre à 18:00 est annulé. » |
| « L'horaire ou le lieu d'une séance d'entraînement a changé. » | « L'entraînement du mardi 29 décembre à 18:00 a changé : regarde le nouvel horaire et le lieu. » |
| Séance rétablie : personne n'est prévenu | « L'entraînement du mardi 29 décembre à 18:00 a bien lieu. » |
| Motif annoncé « visible par l'équipe », mais montré aux seuls coachs | Motif affiché aux familles : Planning, « Mon agenda » et fiche de la séance dans l'app |

- Le motif n'est **jamais dans la notification** : c'est un texte libre, il s'afficherait sur un écran verrouillé.
- **Accepté par Rida** : un motif déjà saisi par un coach deviendra visible par les familles de l'équipe, comme le formulaire du site l'annonçait. L'app ne le disait pas : elle le dira.

## 3. Relever les présences

- La feuille est remplie d'après les réponses : « Absent·e » donne Absent ; tous les autres sont Présents. Le coach corrige.
- **« Valider les présences »**, avec le total : « 4 présents, 1 absent ». Un seul geste si tout est juste ; la séance n'est plus « À relever ».
- Corriger une ligne enregistre tout de suite, comme aujourd'hui, et enregistre aussi le reste de la feuille : jamais de relevé à moitié fait. Une seconde correction reste possible.
- Un relevé déjà fait s'ouvre avec ses valeurs, sans rien remplir à la place du coach.
- Ouvrir la feuille n'enregistre rien.

## 4. Séances précédentes

- « Voir les séances précédentes » sous « Dernières séances » : les séances des 120 derniers jours, dix de plus à chaque appui. « Dernières séances » montre toujours les deux dernières.
- Rien de plus ancien : le bouton disparaît.

## 5. Graphique des présences

Demande de Rida : voir combien de joueurs sont présents ou absents.

- **« Présences des 8 dernières séances »**, en haut de « Dernières séances » : une colonne par séance relevée, présents en bas, retards, puis absents, le nombre écrit dans chaque partie, la date dessous. Au-dessus, la moyenne : « En moyenne 9 joueurs sur 10, retards compris ».
- Seules les séances **relevées** comptent, même règle que l'assiduité de la page Équipe : sans relevé, on ne suppose pas que tout le monde était là. À partir de deux séances relevées ; avant, pas de graphique.
- Toucher une colonne ouvre la séance. Lecteur d'écran : « vendredi 18 décembre, 8 présents, 1 retard, 1 absent ».
- **Prochaines séances** : une barre fine sous les réponses, présents, incertains, absents, puis sans réponse en gris. Pas de barre si personne n'a répondu. Le texte actuel reste.
- Réservé aux coachs et aux admins, comme la page. Aucun nom.
- Couleurs : vert et rouge du site, jaune plus clair que l'ocre du site, que les daltoniens confondent avec le rouge. Jamais la couleur seule : légende et nombres écrits.

## Ce qui ne change pas

Choix de l'équipe, créneaux (ajouter, modifier, arrêter), dernières et prochaines séances, compteurs, relances, annuler, modifier et rétablir une séance, bouton Planning. Un test par élément, passé d'abord sur les écrans actuels.

## API

Ajouts seulement ; l'app déjà installée continue de marcher. Aucune migration.

1. `POST /trainings/cancel-period` `{ from, to, teamIds, reason? }` : dates locales incluses, 120 jours au plus. Chaque équipe doit être gérée par la personne, sinon tout est refusé et rien n'est annulé. Une notification `TRAINING_CANCELLED` par personne et par appel. Rappeler la route avec la même période n'annule et n'envoie rien de plus.
2. `PUT /trainings/{id}/attendance` `{ marks: [{ licencieId, status }] }` : toute la feuille en un envoi ; un licencié hors de l'équipe fait refuser l'envoi. La route d'une seule personne reste.
3. `PlanningEventDto.cancelReason`, `null` pour un match.
4. `TrainingOccurrenceDto.attendance.present` : effectif de l'équipe moins retards et absents, pour le graphique.
5. Notifications datées, dans le fuseau du club ; `TRAINING_CHANGED` au rétablissement d'une séance à venir.

## Changes

1. API d'abord, avec tests (droits, autre club, autre équipe, fuseau, une seule notification) et `docs/TEAM_LIFE.md`, `docs/PUSH.md`.
2. Site puis app, types régénérés depuis l'API. Site : `TeamTrainingsManager`, `OccurrenceSheet`, `PlanningView`, `AgendaRow`. App : écran Entraînements, fiche de la séance, `WeekPlanning`, `AgendaRow`.
3. `docs/FONCTIONNALITES.md`.

Ordre de mise en ligne : API, puis site, puis app à sa prochaine version.

## Hors de ce plan

- Un graphique par joueur : l'assiduité reste dans la page Équipe.
- Rétablir une période en un geste.
- Changer le jour d'un créneau recrée ses séances, y compris dans une période annulée : comportement actuel, la feuille « Modifier le créneau » n'est pas touchée.

## Stop conditions

- Une route existante devrait changer de forme.
- Un essai enverrait une vraie notification à une famille.

## Maquettes

Envoyées à Rida le 25/12/2026, faites avec les vrais écrans et des données fictives : page avec le graphique (site et app), période pour une équipe et pour tout le club, motif côté famille, présences (site et app). Écarts : la barre grise « 10 sans réponse » n'apparaîtra pas ; la feuille de la période suit la même forme dans l'app.
