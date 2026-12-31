# Plan 27 : des menus plus courts, selon les droits de chacun

Dépôts : `ball-manager-back` (3710a00), `ball-manager-web` (5353eea), `ball-manager-app` (2fc9536). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

Demandes du club : moins d'entrées dans les menus, et ne jamais montrer une entrée à qui n'y a pas droit.

## Constat

1. Espace public et app : six entrées pour tout le monde. « Dérogations » porte un cadenas pour les joueurs, les parents et les visiteurs, qui n'y auront jamais accès.
2. Espace club : treize entrées pour un admin, dont dix hors Administration.
3. **Dérogations, espace public et app : un coach voit et peut annuler les demandes de toutes les équipes.** `loadLicencieActor` traduit `public_coach` en coach de tout le club, sans lire `coached_team_ids`. L'espace club est juste.

## 1. Espace public (site) et app

| Qui | Menu |
|---|---|
| Visiteur sans compte | Accueil, Matchs, Tables |
| Joueur, parent | Accueil, Équipe, Matchs, Tables |
| Coach, coordinateur, admin | Accueil, Équipe, Matchs, Tables |

- **Matchs** a des onglets : Matchs, Résultats, et **Dérogations seulement pour un coach, un coordinateur ou un admin**. Les autres ne voient ni l'onglet, ni cadenas.
- Accueil et Tables restent visibles d'un visiteur : l'Accueil est l'endroit où il se connecte, le classement des tables est public.
- Pendant le chargement, le menu garde la forme de la dernière visite de l'appareil : une entrée ne surgit pas sous le doigt.
- Les raccourcis « Dérogations » et « Demander une dérogation » de l'Accueil restent.

## 2. Espace club

| Entrée du menu | Onglets |
|---|---|
| Accueil | |
| Matchs | Matchs, Résultats, Dérogations |
| Équipes | Équipes, Joueurs, Entraînements, Planning |
| Tables de marque | |
| Sondages | |
| Administration : Suivi, Tâches coachs, Réglages | Inchangés |

- Chaque entrée et chaque onglet suit les droits actuels : un joueur ne voit ni Dérogations, ni Entraînements, ni Tables de marque, ni Sondages.
- Une section réduite à un seul onglet n'affiche pas d'onglets.
- Barre du bas sur téléphone : Accueil, Matchs, Équipes, Tables, puis « Menu » s'il reste des entrées.

## 3. Un coach ne voit que les demandes de ses équipes

- Il voit, propose, répond et annule pour les équipes cochées sur sa fiche, et pour les demandes qu'il a faites lui-même. Même règle que les entraînements et les convocations.
- Coordinateurs et admins : inchangés, tout le club.
- **À savoir** : un coach dont aucune équipe n'est cochée ne pourra plus créer de demande. L'écran le lui dira : « Aucune équipe ne t'est associée. Un administrateur peut le faire depuis la liste des joueurs. »

## Rien ne disparaît

- **Aucune adresse ne change** : `/resultats`, `/derogations`, `/joueurs`, `/planning`, `/entrainements` restent, et l'entrée de menu de leur section s'allume. Liens reçus par email ou notification, favoris et liens de l'app déjà installée continuent de marcher.
- Un visiteur qui ouvre `/derogations` ou `/equipes` par un lien voit la porte de connexion, comme aujourd'hui.
- Chaque page garde son titre, ses boutons et son contenu ; seuls les onglets s'ajoutent sous le titre.
- Un test par entrée actuelle : elle s'atteint en deux appuis au plus, pour chaque rôle qui y a droit.

## Changes

1. API : `loadLicencieActor` lit `coached_team_ids` ; tests (autre équipe : ni lecture, ni proposition, ni annulation ; demande faite avant : toujours lisible par son auteur) ; `docs/DEROGATION_REQUESTS.md`. Aucune migration, aucune route nouvelle.
2. Site : `nav.ts`, `PublicNav.tsx`, un composant d'onglets de section commun, posé sur les pages concernées.
3. App : `(tabs)/_layout.tsx`. Résultats et Dérogations quittent la barre ; leurs routes restent.
4. `docs/FONCTIONNALITES.md`.

## Hors de ce plan

- Les pages elles-mêmes, l'Administration, le plan 26.

## Validation

- Visiteur, joueur, parent de deux enfants, coach, coordinateur, responsable des tables, admin.
- Changer de personne sur un même appareil : le menu et les onglets suivent.
- 320, 390, 768 et 1 280 px ; clavier et lecteur d'écran ; lint, types et tests sans avertissement.

## Stop conditions

- Une page ne serait plus atteignable pour un rôle qui y a droit : demander au club.

## Maquettes

Envoyées au club le 25/12/2026, données fictives : menu du bas du site (famille, coach, visiteur), de l'app (famille, coach), menu de gauche de l'espace club. La barre du bas de l'app et le menu de l'espace club sont redessinés avec les mêmes icônes. La barre du bas de l'espace club n'y figure pas.
