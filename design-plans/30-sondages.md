# Plan 30 : Sondages, résultats réservés aux responsables et relances justes

Dépôts : `ball-manager-back` (ea06df9), `ball-manager-web` (df1bee9), `ball-manager-app` (314f15e). Statut : **validé par le club le 26/12/2026, avec ses maquettes, l'interrupteur pour les coachs, le lot 4 et le lot 5 (équipes multiples, demandé le 26/12/2026), en ligne.**

Espace club, espace public et app. Constats lus dans le code.

## La règle : qui voit les réponses

| | Joueurs et parents | Coachs de l'équipe | Responsables du club |
|---|---|---|---|
| Présences aux entraînements, disponibilités et convocations des matchs | **Jamais.** Aucun interrupteur | Oui | Admin : oui |
| Sondage d'équipe | Non, sauf si le coach active l'interrupteur | Oui | Oui |
| Sondage du club | Non, sauf si le club active l'interrupteur | Non, sauf interrupteur | Oui |

- **Entraînements et matchs** : l'API applique déjà cette règle. Rien ne change à l'écran ; des tests la verrouillent pour chaque route (joueur, parent, coach d'une autre équipe).
- **Interrupteur « Montrer les résultats aux répondants »** : désactivé par défaut. Il remplace la liste « Résultats visibles par » de l'espace club et reprend l'interrupteur déjà présent chez les coachs.
- Activé, il montre **les totaux seulement, jamais les noms**, et seulement à ceux qui ont répondu. Texte libre : le nombre de réponses seulement, comme aujourd'hui.
- **Nouveau** : il peut aussi être changé après l'envoi, sur la page du sondage.
- Les sondages déjà envoyés gardent leur réglage.

L'application ne peut pas savoir qu'un sondage libre parle d'un match : son titre est du texte. L'interrupteur reste donc désactivé tant que quelqu'un ne l'active pas.

## Lot 1, avant le 4 janvier : les relances

### Relance automatique trop tôt

**Aujourd'hui** : elle part dès qu'il reste moins de 48 h. Un sondage de 24 h est relancé dans les minutes qui suivent son envoi.

**Ensuite** :

- Elle part 48 h avant la fin, mais jamais moins de 24 h après l'envoi ou la réouverture.
- Sondage de moins de 36 h : pas de relance automatique, et le formulaire le dit.
- L'historique affiche la date réelle ; le formulaire aussi, ou « environ 24 h après l'envoi » quand la fin est proche. Une relance automatique déjà partie n'est plus annoncée comme prévue.
- La nuit, la pause des rappels, les 12 h entre deux relances et la limite de trois ne changent pas.

### Connecté après l'envoi

**Aujourd'hui** : la personne reste « non joignable » et n'est jamais relancée.

**Ensuite** : tant que le sondage est ouvert, elle passe dans « Sans réponse » dans les minutes qui suivent sa connexion, et les relances la comprennent. Pas de notification à ce moment-là : le sondage est sur son accueil.

## Lot 2 : le contenu

### Message de relance

**Aujourd'hui** : gardé dans l'historique, jamais lu par les familles.

**Ensuite** : affiché en haut du sondage, « Message de ton coach » ou « Message du club », aux personnes relancées qui n'ont pas encore répondu. La notification reste générique. L'aide sous le champ le précise. Les messages écrits avant la mise en ligne ne sont pas montrés : leurs auteurs ne s'y attendaient pas.

### « Certaines équipes » comprend les coachs

**Aujourd'hui** : un sondage du club à une équipe oublie les coachs dont ce n'est pas l'équipe de joueur ; celui d'un coach les comprend.

**Ensuite** : la même règle partout. Les effectifs affichés avant l'envoi les comptent, chacun une seule fois.

### Résultats retrouvés

Seulement pour un sondage dont l'interrupteur est activé : il reste 14 jours sur l'accueil après sa fin, dans « Résultats de sondages », pour ceux qui ont répondu. Sinon il quitte l'accueil comme aujourd'hui.

## Lot 3 : la liste de l'espace club

- Une seule liste : **En cours** (fin la plus proche d'abord), **Brouillons**, **Terminés** (repliés, le plus récent d'abord).
- « Tous », « Club » et « Équipes » restent en filtre, avec les mêmes adresses.
- Une barre de réponses par ligne.
- Le même calcul partout, site et app : réponses sur personnes attendues (« 9/13 »). Les non joignables restent affichés à côté.

## Lot 4 : plusieurs coachs par équipe

Demande du club : autant de coachs que nécessaire pour une équipe, un coach peut avoir plusieurs équipes. Pas de différence entre coach et assistant.

**Aujourd'hui** : la base le permet déjà (`coached_team_ids`), en cochant les équipes personne par personne. Mais la fiche d'équipe oublie un coach qui n'y joue pas, et rien ne permet de partir de l'équipe.

**Ensuite** :

- Page Joueurs, bouton **« Coachs »** sur chaque équipe (admins) : voir les coachs, en ajouter, en retirer. Un coach garde ses autres équipes.
- Retirer la dernière équipe d'un coach retire son rôle ; c'est annoncé avant d'enregistrer.
- La fiche d'équipe (site et app) montre tous ses coachs.
- Tous les coachs d'une équipe ont les mêmes droits et reçoivent les mêmes messages : déjà le cas.
- Aucune migration.

## Lot 5 : un joueur dans plusieurs équipes

**Aujourd'hui** : une fiche n'a qu'une équipe (`team_id`).

**Ensuite** :

- Une équipe **principale** et autant d'autres équipes que nécessaire (`extra_team_ids`). La principale garde son rôle : catégorie des sondages, répartition automatique.
- Dans chacune de ses équipes, la personne est un joueur comme les autres : effectif, entraînements, matchs, disponibilités, convocations, maillots, sondages, rappels, planning et accueil. Elle répond séparément pour chaque séance.
- Tables de marque : un match de n'importe laquelle de ses équipes la rend indisponible.
- Droits : les coachs de ses autres équipes voient sa fiche et sa photo comme ceux de la principale.
- Page Joueurs : une ligne dans chaque équipe avec « Aussi en U15 (F) » ; le bouton « Rôles » devient « Équipes et rôles ». Glisser depuis sa deuxième équipe ne change que celle-ci. Choisir une autre de ses équipes comme principale les échange.
- Retirer la principale promeut la suivante.
- **Migration `20261226100000_licencies_extra_teams.sql`, à appliquer avant l'API.** Sans effet sur ce qui est en ligne.

### Deux matchs en même temps

- Deux matchs qui commencent à moins de 2 h d'écart (durée utilisée pour les tables ; le trajet n'est pas compté).
- La personne, joueur ou coach, est prévenue en haut de son accueil, avec un lien vers chaque match.
- Le coach voit qui est pris ailleurs sur la page du match, et sous chaque nom en choisissant les convoqués : « Convoqué·e en U18 (F) à 16:00 ».
- Rien n'est bloqué. L'alerte disparaît quand la personne se dit indisponible, refuse, ou n'est pas convoquée. Un coach reste signalé tant que les deux matchs se chevauchent.
- Pas de notification dédiée. Aucune migration.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| Liste Club, liste Équipes, brouillons, sondages clos | Une liste rangée et ses filtres |
| Titre, question, équipes, date de fin, chiffres, état | Identiques ; « Ouvert » et « Clos » deviennent le titre du groupe |
| « Résultats visibles par » : staff ou répondants | L'interrupteur, mêmes deux réglages |
| Relance automatique, activée par défaut | Identique, avec sa date |
| Titre, question, précisions, types de réponse, choix, destinataires, effectifs, aperçu du téléphone | Identiques |
| Brouillon : modifier, envoyer, supprimer | Identiques |
| Exporter, clore, relancer, relancer la sélection, rouvrir, supprimer | Identiques |
| Chiffres, filtre par catégorie, graphique, tableau, destinataires, recherche, historique | Identiques |
| Coach, site et app : créer, suivre, relancer, clore, rouvrir, supprimer | Identiques |
| Répondre pour chaque enfant, changer sa réponse jusqu'à la fin | Identique |

Un test par ligne, passé d'abord sur les écrans actuels.

## API

- `PATCH …/polls/:pollId/results-visibility` (club) et `POST …/team-polls/:pollId/results-visibility` (coach) : sondage envoyé ou clos, mêmes droits que « clore ».
- Résultats : `resultsVisibility` et la date de la relance automatique à venir, ou `null`.
- Détail public : `reminderMessage` par personne, `null` si elle a répondu.
- Accueil : les résultats récents arrivent dans une liste à part. Les apps déjà installées ne les reçoivent pas.
- Le passage régulier des rappels met à jour `reachable` des destinataires des sondages ouverts.
- Une migration, pour le lot 5 seulement.

## Changes

1. API : `modules/polls`, `push/reminders.ts`, `contracts/polls.ts`, tests, `docs/API_ROUTES.md`.
2. Site : `features/polls`, `features/team-polls`, accueil public, `docs/FONCTIONNALITES.md`.
3. App : `features/polls`, `features/team-polls`, accueil. Même carte « Résultats de sondages » que le site.

Ordre : API, site, app. L'app attend sa prochaine version.

## Hors de ce plan

- ~~Message de relance des entraînements et des matchs~~ : fait ensuite. Lu sur la carte de l'accueil (« Relance de ton coach ») par les personnes relancées qui n'ont pas répondu ; messages écrits avant le 27/12/2026 non montrés.
- Le graphique et l'écran des destinataires.

## Validation

- Admin, correspondant, coach, coach d'une autre équipe, joueur, parent de deux enfants.
- Sondages de 24 h, 35 h, 36 h, 3 jours, rouvert ; changement d'heure ; nuit.
- 320, 390, 768 et 1 280 px ; clavier et lecteur d'écran.
- Aucun vrai sondage ni vraie notification envoyés.

## Stop conditions

- Un nom ou une réponse d'une autre personne deviendrait visible d'une famille.
- Un compte d'entraînement ou de match sortirait de l'API pour quelqu'un qui ne gère pas l'équipe.
