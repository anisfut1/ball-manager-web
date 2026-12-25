# Plan 25 : Entraînements, quatre points qui gênent les coachs

Dépôts : `ball-manager-back` (095d51e), `ball-manager-web` (8e75be8), `ball-manager-app` (04e557e). Statut : **à valider, avec ses maquettes.**

La page garde sa présentation, son ordre et tous ses boutons. Ce plan ajoute quatre choses, sur le site (espace public et espace club) et dans l'app. Constats lus dans le code.

## 1. Annuler une période

**Aujourd'hui** : chaque séance s'annule une par une, avec une notification à chaque fois.

**Ensuite** : « Annuler une période », sous le titre « Prochaines séances », pour l'équipe affichée.

- Du, au (inclus), motif facultatif. La liste des séances concernées s'affiche avant de valider, avec le nombre de réponses déjà reçues. Le bouton dit combien de séances sont annulées.
- Une seule notification par famille : « Pas d'entraînement du 27 décembre au 10 janvier. »
- Les séances restent visibles, « Annulées », et se rétablissent une par une, comme aujourd'hui.
- Aucune séance dans la période : le bouton est inactif et la feuille le dit.
- Une séance déjà commencée ou déjà annulée n'est pas touchée.

## 2. Bien annoncer une annulation

| Aujourd'hui | Ensuite |
|---|---|
| « Une séance d'entraînement de ton équipe est annulée. » | « L'entraînement du mardi 29 décembre à 18:00 est annulé. » |
| « L'horaire ou le lieu d'une séance d'entraînement a changé. » | « L'entraînement du mardi 29 décembre à 18:00 a changé : regarde le nouvel horaire et le lieu. » |
| Séance rétablie : personne n'est prévenu | « L'entraînement du mardi 29 décembre à 18:00 a bien lieu. » |
| Motif annoncé « visible par l'équipe », mais montré aux seuls coachs | Motif affiché aux familles : Planning, « Mon agenda » et fiche de la séance dans l'app |

- Le motif n'est **jamais dans la notification** : c'est un texte libre, il s'afficherait sur un écran verrouillé.
- Un motif déjà saisi par un coach deviendra visible par les familles de l'équipe, comme le formulaire du site l'annonçait. L'app ne le disait pas : elle le dira.

## 3. Relever les présences

- La feuille est remplie d'après les réponses : « Absent·e » donne Absent ; tous les autres sont Présents. Le coach corrige.
- **« Valider les présences »**, avec le total : « 4 présents, 1 absent ». Un seul geste si tout est juste ; la séance n'est plus « À relever ».
- Corriger une ligne enregistre tout de suite, comme aujourd'hui, et enregistre aussi le reste de la feuille : jamais de relevé à moitié fait. Une seconde correction reste possible.
- Un relevé déjà fait s'ouvre avec ses valeurs, sans rien remplir à la place du coach.
- Ouvrir la feuille n'enregistre rien.

## 4. Séances précédentes

- « Voir les séances précédentes » sous « Dernières séances » : les séances des 120 derniers jours, dix de plus à chaque appui. « Dernières séances » montre toujours les deux dernières.
- Rien de plus ancien : le bouton disparaît.

## Ce qui ne change pas

Choix de l'équipe, créneaux (ajouter, modifier, arrêter), dernières et prochaines séances, compteurs, relances, annuler, modifier et rétablir une séance, bouton Planning. Un test par élément, passé d'abord sur les écrans actuels.

## API

Ajouts seulement ; l'app déjà installée continue de marcher. Aucune migration.

1. `POST /teams/{teamId}/trainings/cancel-period` `{ from, to, reason? }` : dates locales incluses, 120 jours au plus, coach de l'équipe ou admin. Une notification `TRAINING_CANCELLED` par appel, aucune si rien n'est annulé.
2. `PUT /trainings/{id}/attendance` `{ marks: [{ licencieId, status }] }` : toute la feuille en un envoi ; un licencié hors de l'équipe fait refuser l'envoi. La route d'une seule personne reste.
3. `PlanningEventDto.cancelReason`, `null` pour un match.
4. Notifications datées, dans le fuseau du club ; `TRAINING_CHANGED` au rétablissement d'une séance à venir.

## Changes

1. API d'abord, avec tests (droits, autre club, autre équipe, fuseau, une seule notification) et `docs/TEAM_LIFE.md`, `docs/PUSH.md`.
2. Site puis app, types régénérés depuis l'API. Site : `TeamTrainingsManager`, `OccurrenceSheet`, `PlanningView`, `AgendaRow`. App : écran Entraînements, fiche de la séance, `WeekPlanning`, `AgendaRow`.
3. `docs/FONCTIONNALITES.md`.

Ordre de mise en ligne : API, puis site, puis app à sa prochaine version.

## Hors de ce plan

- Annuler une période pour **toutes les équipes à la fois** : un admin le fait équipe par équipe.
- Rétablir une période en un geste.
- Changer le jour d'un créneau recrée ses séances, y compris dans une période annulée : comportement actuel, la feuille « Modifier le créneau » n'est pas touchée.

## Stop conditions

- Une route existante devrait changer de forme.
- Un essai enverrait une vraie notification à une famille.

## Maquettes

Envoyées à Rida le 25/12/2026, faites avec les vrais écrans et des données fictives : période et motif (site), présences (site et app). Écarts : le bouton « Annuler une période » sera sous le texte, sur toute la largeur utile, sans le resserrer ; dates au format français. La période et les séances précédentes suivent la même forme dans l'app.
