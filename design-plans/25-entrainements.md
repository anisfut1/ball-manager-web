# Plan 25 : Entraînements, quatre points qui gênent les coachs, et le carrousel des présences

Dépôts : `ball-manager-back` (095d51e), `ball-manager-web` (8e75be8), `ball-manager-app` (04e557e). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

La page garde sa présentation, son ordre et tous ses boutons. Ce plan ajoute cinq choses, sur le site (espace public et espace club) et dans l'app. Constats lus dans le code.

## 1. Annuler une période

**Aujourd'hui** : chaque séance s'annule une par une, avec une notification à chaque fois.

**Ensuite** : « Annuler une période », sous le texte de « Prochaines séances ». Demande du club : une équipe, **ou tout le club**.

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
- **Accepté par le club** : un motif déjà saisi par un coach deviendra visible par les familles de l'équipe, comme le formulaire du site l'annonçait. L'app ne le disait pas : elle le dira.

## 3. Relever les présences

- La feuille est remplie d'après les réponses : « Absent·e » donne Absent ; tous les autres sont Présents. Le coach corrige.
- **« Valider les présences »**, avec le total : « 4 présents, 1 absent ». Un seul geste si tout est juste ; la séance n'est plus « À relever ».
- Corriger une ligne enregistre tout de suite, comme aujourd'hui, et enregistre aussi le reste de la feuille : jamais de relevé à moitié fait. Une seconde correction reste possible.
- Un relevé déjà fait s'ouvre avec ses valeurs, sans rien remplir à la place du coach.
- Ouvrir la feuille n'enregistre rien.

## 4. Séances précédentes

- « Voir les séances précédentes » sous « Dernières séances » : les séances des 120 derniers jours, dix de plus à chaque appui. « Dernières séances » montre toujours les deux dernières.
- Rien de plus ancien : le bouton disparaît.

## 5. Le carrousel du coach

Demandes du club : voir combien de joueurs sont présents ou absents, la prochaine séance d'abord, puis les suivantes, le match et les huit dernières séances, en glissant ou avec des flèches. Remplace un premier graphique en colonnes, jugé peu parlant.

**Où** : en premier sur la page Entraînements, juste sous le choix de l'équipe, sur le site et dans l'app. **Coachs de l'équipe et admins seulement** : un joueur ou un parent n'a pas accès à cette page, et l'API refuse ces données.

**Quelles vues** : tous les rendez-vous de l'équipe des **7 prochains jours**, à partir de maintenant, dans l'ordre, entraînements et matchs mélangés. Puis, toujours en dernier, les 8 dernières séances.

| On est | Vues |
|---|---|
| Lundi | entraînement 1, entraînement 2, match, 8 dernières séances |
| Mercredi, après l'entraînement 1 | entraînement 2, match, entraînement 1 de la semaine d'après, 8 dernières séances |

- Un rendez-vous quitte le carrousel quand il est terminé ; le suivant prend sa place et un nouveau entre à la fin.
- **Sans fin** : après la dernière vue, on revient à la première, dans les deux sens.
- Rien dans les 7 jours (vacances) : le prochain rendez-vous dans les 28 jours, puis les 8 dernières séances.
- Un rendez-vous annulé ou reporté n'y figure pas ; il reste dans « Prochaines séances » ou dans Matchs.
- On glisse, on touche les flèches, ou on utilise le clavier. Le bord de la vue suivante dépasse. Points et « 1 sur 4 » en dessous. Jamais de défilement automatique. Ordinateur : deux vues à la fois.

**Une vue d'entraînement** : jour, heures, lieu ; le nombre de joueurs qui viennent en grand, sur l'effectif ; une barre ; puis les joueurs par groupe : viennent, incertains, absents, sans réponse, avec leur photo si elle existe. « Relancer les 4 sans réponse » ouvre la relance actuelle (message facultatif, mêmes limites) : jamais d'envoi au premier appui. Toucher la vue ouvre la séance.

**Une vue de match**, selon l'étape :

| Étape | Affiché |
|---|---|
| Rien demandé | « Disponibilités pas encore demandées » |
| Disponibilités demandées | disponibles, incertains, indisponibles, sans réponse |
| Convocation envoyée | confirmés, ne viennent pas, en attente |

Bouton « Ouvrir le match », où se font la demande, la convocation et les relances, comme aujourd'hui.

**Les 8 dernières séances** : une ligne par joueur, une colonne par séance relevée, retard « R », absence « A », total des absences à droite, nombre de présents en bas, moyenne en grand. Les plus absents d'abord.

- Seules les séances **relevées** comptent, même règle que l'assiduité de la page Équipe. Aucune : « Relève les présences d'une séance pour voir ce bilan. »
- L'effectif est celui d'aujourd'hui ; une case vide si le joueur n'était pas encore relevé à cette séance alors que d'autres l'étaient.
- Toucher une colonne ouvre la séance.

**Couleurs** : vert et rouge du site, jaune plus clair que l'ocre du site, que les daltoniens confondent avec le rouge (contrôle automatique passé). Jamais la couleur seule : lettres, icônes, noms et nombres.

## Ce qui ne change pas

Choix de l'équipe, créneaux (ajouter, modifier, arrêter), dernières et prochaines séances, compteurs, relances, annuler, modifier et rétablir une séance, bouton Planning. Un test par élément, passé d'abord sur les écrans actuels.

## API

Ajouts seulement ; l'app déjà installée continue de marcher. Aucune migration.

1. `POST /trainings/cancel-period` `{ from, to, teamIds, reason? }` : dates locales incluses, 120 jours au plus. Chaque équipe doit être gérée par la personne, sinon tout est refusé et rien n'est annulé. Une notification `TRAINING_CANCELLED` par personne et par appel. Rappeler la route avec la même période n'annule et n'envoie rien de plus.
2. `PUT /trainings/{id}/attendance` `{ marks: [{ licencieId, status }] }` : toute la feuille en un envoi ; un licencié hors de l'équipe fait refuser l'envoi. La route d'une seule personne reste.
3. `PlanningEventDto.cancelReason`, `null` pour un match.
4. `GET /teams/{teamId}/coach-board` (deux espaces, coach de l'équipe ou admin, 403 sinon) : les vues du carrousel et la grille en un seul appel. L'API choisit la fenêtre de 7 jours, le site et l'app ne font qu'afficher.
5. Notifications datées, dans le fuseau du club ; `TRAINING_CHANGED` au rétablissement d'une séance à venir.

## Changes

1. API d'abord, avec tests (droits, autre club, autre équipe, fuseau, une seule notification) et `docs/TEAM_LIFE.md`, `docs/PUSH.md`.
2. Site puis app, types régénérés depuis l'API. Site : `TeamTrainingsManager`, `OccurrenceSheet`, `PlanningView`, `AgendaRow`. App : écran Entraînements, fiche de la séance, `WeekPlanning`, `AgendaRow`.
3. `docs/FONCTIONNALITES.md`.

Ordre de mise en ligne : API, puis site, puis app à sa prochaine version.

## Hors de ce plan

- Le carrousel sur l'Accueil ou la page Équipe.
- Rétablir une période en un geste.
- Changer le jour d'un créneau recrée ses séances, y compris dans une période annulée : comportement actuel, la feuille « Modifier le créneau » n'est pas touchée.

## Stop conditions

- Une route existante devrait changer de forme.
- Un essai enverrait une vraie notification à une famille.

## Maquettes

Envoyées au club le 25/12/2026, faites avec les vrais écrans et des données fictives : les quatre vues du carrousel, la page entière (site sur téléphone et ordinateur, app), période pour une équipe et pour tout le club, motif côté famille, relevé des présences (site et app). Ne figurent pas : le match avant la convocation, ni la feuille de la période dans l'app, de même forme que sur le site.
