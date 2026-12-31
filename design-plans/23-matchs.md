# Plan 23 : page Matchs, voir les reports et trouver son équipe

Dépôts : `ball-manager-web` (7d35b2e), `ball-manager-app` (8f17807). Aucun changement d'API. Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

Écran : la liste des matchs, sur le site (`/public/{club}/matchs` et `/c/{club}/matchs`) et l'onglet Matchs de l'app. La fiche d'un match n'est pas concernée.

## Constat

1. **Un match reporté, annulé ou forfait s'affiche comme un match normal sur le site**, avec son heure. L'app le signale. Constaté sur les vrais écrans, données fictives (`TimelineRow` ne lit pas `status`).
2. **Le badge de dérogation des administrateurs a disparu de la liste du site** : la page le demande toujours (`showDerogation`), mais la ligne ne l'affiche plus depuis la refonte « feuille de match ».
3. **Le filtre par équipe peut ne rien trouver.** Il compare le nom brut de l'équipe (« SM ») au nom affiché, complété du genre (« SM (M) »). Une équipe dont le nom ne finit pas par « M » ou « F » donne « Aucun match ». Même code dans l'app. Lu dans le code, pas constaté en production.
4. **Il faut choisir son équipe dans toute la liste à chaque visite**, même pour un coach ou une famille reconnus.
5. **Les gymnases sont écrits dans le code** (Clavel et Lido). Tout autre gymnase, ou un autre club, tombe dans « Autre salle ».
6. **Site, téléphone** : le bouton « Cette semaine » est caché, il faut repasser par la liste des journées.
7. **App** : une grande carte par match, avec le gymnase et « Domicile » répétés sous le titre qui les donne déjà ; pas de liste des journées, seulement les flèches.
8. Le numéro de rencontre n'apparaît nulle part dans la liste.

## Design decision

### La ligne d'un match, la même partout

- L'heure ; l'équipe et l'adversaire avec leurs logos ; la salle à l'extérieur seulement ; puis « n° 1502 · J9 · Départementale », sur une seule ligne, coupée si elle est longue (elle est entière dans la fiche).
- **Reporté, annulé, forfait** : un badge sur la ligne de l'équipe, et l'heure barrée pour un report ou une annulation. Badge de dérogation pour les administrateurs.
- Match joué : score du club d'abord et V, D ou N, comme aujourd'hui sur le site.
- **Au-dessus de la liste**, seulement s'il y en a : « 1 match reporté, 1 match annulé cette journée ».

### Trouver son équipe

- **« Mes équipes »** : un bouton par équipe de la personne ouverte sur l'Accueil, pour qui est reconnu, dans l'espace public et l'app. Un second appui l'enlève. Rien n'est filtré d'office. Une personne non reconnue ne voit pas cette ligne.
- Le filtre par équipe compare les équipes de la même façon que l'API : il fonctionne pour toutes. Les noms portent leur genre, et deux équipes « U13 » ne se confondent plus. Une équipe inactive n'est proposée que si elle a un match cette saison.

### Gymnases

- Un titre par gymnase réel, avec son nom, le plus utilisé de la journée d'abord. « Autre salle » ne sert plus que si le gymnase est inconnu. Deux écritures d'un même gymnase (accents, majuscules, ponctuation) restent ensemble.

### Journées

- Site, téléphone : « Cette semaine » revient, en icône.
- App : toucher la journée ouvre la liste de la saison avec le nombre de matchs, comme sur le site. Le nombre de matchs s'affiche sous la journée.

### Rien ne disparaît : relevé des pages actuelles, élément par élément

| Aujourd'hui | Ensuite |
|---|---|
| Filtres Journée, À venir, Passés | Identiques |
| Filtre Tous les lieux, Domicile, Extérieur | Identique |
| Filtre par équipe ; recherche d'équipe et bouton « Filtres » avec son nombre (site) | Identiques, « Mes équipes » en plus |
| « Réinitialiser les filtres » | Identique |
| Journée précédente et suivante, qui sautent les journées vides | Identiques |
| Liste des journées de la saison, nombre de matchs, « Cette semaine » (site) | Identique ; ajoutée dans l'app |
| « Revenir à cette journée » (app), « Cette semaine » (site, ordinateur) | Gardés ; ajouté sur téléphone |
| « N matchs · à venir » ou « passés » | Identique |
| À venir et Passés : un titre par week-end, nombre de matchs, dont à domicile | Identique |
| « À domicile » par gymnase, nombre de matchs, puis jour par jour | Identique, vrai nom de chaque gymnase |
| « À l'extérieur », « Sur la route », salle de chaque match | Identique |
| Heure, équipe, adversaire, logos, « à … » | Identiques |
| Score, V, D ou N | Identiques |
| App : journée et compétition | Gardées, sur la ligne |
| App : « Domicile » et le gymnase sur chaque carte | Dans les titres « À domicile » et du gymnase, une seule fois |
| App : badge Reporté, Annulé, Forfait | Identique ; ajouté sur le site |
| App : équipe qui reçoit en premier | **Changé** : l'équipe du club d'abord, « à … » à l'extérieur, comme sur le site |
| « Aucun match cette journée », « Voir la journée suivante » | Identiques |
| Espace club : « Réservation salle », « Vue publique » ; app : « Réservation salle » | Identiques |
| Lien partageable, retour arrière (site) | Identiques |
| Accueil de l'espace club : « Derniers résultats » | Inchangé |

## Changes

1. Un test par ligne du relevé, passé d'abord sur les écrans actuels (premier commit de chaque dépôt).
2. Site : `HomeMatchesAgenda.tsx`, `MatchesView.tsx`, `JourneePicker.tsx`, `match-filters.ts`. `TimelineRow` sert aussi à l'accueil de l'espace club : les ajouts sont une option.
3. App : `MatchesView.tsx`, `match-filters.ts`, `home-venues.ts`. `MatchCard` reste pour Résultats.
4. Mêmes règles d'équipe et de gymnase, mêmes tests, dans les deux dépôts.
5. `docs/FONCTIONNALITES.md` mis à jour.

## Hors de ce plan

- Un match **sans date** n'est jamais dans la liste : l'API ne l'envoie pas à cette page. Il faudrait changer l'API.
- La fiche d'un match, la réservation de salle.

## Validation

- Club à deux gymnases, à un seul, gymnase inconnu ; équipes « U13 » fille et garçon, « SM », équipe inactive.
- Visiteur, joueur, coach, coach qui a ouvert l'onglet d'un enfant, administrateur.
- 320, 390, 768 et 1 280 px ; lint, types et tests sans avertissement dans les deux dépôts.

## Stop conditions

- Une ligne du relevé ne peut pas être tenue : demander au club.
- Deux gymnases réels finissent sous le même titre.

## Maquettes

Envoyées au club le 25/12/2026, faites avec les vrais écrans et des matchs fictifs : téléphone, app et ordinateur, avant et après. Elles ne montrent pas la liste des journées ouverte dans l'app, ni le badge de dérogation.
