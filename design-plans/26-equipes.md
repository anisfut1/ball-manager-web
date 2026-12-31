# Plan 26 : page Équipe, qui est joignable, résultats et fiches

Dépôts : `ball-manager-back` (3710a00), `ball-manager-web` (5353eea), `ball-manager-app` (2fc9536). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

La page garde sa présentation, ses trois onglets et tous ses blocs. Constats lus dans le code.

## 1. Qui est vraiment joignable

**Aujourd'hui** : « Lien actif » veut dire qu'un lien personnel a été créé (`licencie_public_tokens`). Une famille qui a un compte sans lien est « Sans lien » ; un lien jamais ouvert est « Lien actif ».

**Ensuite**, dans l'Effectif, coachs et admins seulement :

- **« Joignable »** ou **« Pas connecté »**, avec la règle déjà utilisée pour les sondages (`reachable_licencie_ids`) : un compte rattaché et accepté, ou un appareil qui a ouvert le lien.
- En haut, seulement s'il en manque : « 2 joueurs pas encore connectés. Charlie et Robin ne voient ni convocations ni sondages. Un administrateur du club peut leur envoyer un accès. » Au-delà de cinq, les prénoms sont remplacés par le nombre.
- Tout le monde est connecté : « Tous les joueurs sont joignables ».
- « Joignable » ne promet pas une notification : la personne peut les avoir refusées sur son téléphone.
- Un coach garde son badge « Coach », et « Pas connecté » si c'est le cas.

## 2. Ouvrir la fiche d'un joueur

- Toucher une ligne de l'Effectif ouvre la fiche existante : `/public/{club}/joueurs/{id}`, `/c/{club}/joueurs/{id}`, écran Joueur de l'app. Les noms de l'encadrement aussi.
- La fiche garde ses règles d'accès, inchangées. Son retour ramène à l'équipe quand on en vient, sinon aux matchs comme aujourd'hui.

## 3. Résultats de l'équipe

Dans la Vue d'ensemble, **après** le prochain match et le prochain entraînement, pour tous ceux qui voient la page :

- Le bilan de la saison de l'Accueil (`TeamRecords`), pour cette équipe : victoires, défaites, derniers résultats, plus large victoire.
- « Dernier match : 41–35 contre Mauguio », qui ouvre le match.
- « 3e sur 8 de sa poule, classement et tous les résultats », qui ouvre Résultats sur cette équipe. Sans classement connu : « Classement et tous les résultats ». Équipe dans plusieurs poules : la plus récente, comme dans Résultats.
- Aucun match joué, ou panne : pas de bloc. Il se charge à part et ne retarde jamais le reste.

## 4. Toutes les équipes, pour un admin

Espace public et app, onglet Équipe : sous « Mes équipes », « Toutes les équipes », les autres équipes actives du club, pour les admins seulement. Un admin à une seule équipe voit la liste au lieu d'être envoyé directement sur sa page. Personne d'autre ne voit de changement.

## Petites corrections

- Adversaire et gymnase du prochain match sans capitales.
- Site, coach : « Voir la séance » sur le prochain entraînement, et entraînement ouvrable dans l'onglet Planning, comme dans l'app.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| Nom, nombre de joueurs et de coachs, « Ajouter à mon agenda » | Identiques |
| Vue d'ensemble, Planning, Effectif | Identiques |
| Prochain match : adversaire, date, domicile ou extérieur, lieu, état de la convocation, « Gérer » ou « Voir le match » | Identique, sans capitales |
| Prochain entraînement : jour, heures, lieu, réponses, « Gérer les entraînements » | Identique, « Voir la séance » ajouté sur le site |
| Sondages de l'équipe, encadrement, « Voir l'effectif » | Identiques |
| Effectif : photo, nom, badge Coach, absences et retards | Identique, la ligne s'ouvre |
| « 7 / 10 avec un lien personnel actif », « Lien actif », « Sans lien » | **Remplacés** par « Joignable » et « Pas connecté » |
| « Mes équipes » ; une seule équipe : sa page directement | Identique, sauf pour un admin |
| Espace club : liste de toutes les équipes | Identique |

Un test par ligne, passé d'abord sur les écrans actuels (premier commit du site et de l'app).

## API

Ajout seulement, aucune migration : `TeamOverviewDto.roster[].reachable`, `null` pour qui ne gère pas l'équipe. `hasPersonalLink` reste, l'app installée l'utilise.

## Changes

1. API : `team-overview.ts`, contrat, tests (compte seul, lien jamais ouvert, demande de compte en attente, parent), `docs/TEAM_LIFE.md`.
2. Site : `TeamPageView`, `PublicTeamPageApp`, `ClubTeamPageApp`, `PublicTeamsApp`, pages Joueur. `TeamRecords` sert déjà à l'Accueil : ajouts en option.
3. App : `TeamPage`, onglet Équipe, Résultats ouvrable sur une équipe.
4. `docs/FONCTIONNALITES.md`.

Ordre de mise en ligne : API, site, puis app à sa prochaine version.

## Hors de ce plan

- Envoyer un accès depuis cette page : il s'envoie depuis la liste des joueurs, par un admin.
- Coordonnées des joueurs ou des coachs.

## Stop conditions

- Un parent ou un joueur pourrait savoir qui est connecté.
- La fiche d'un joueur s'ouvrirait à quelqu'un qui n'y a pas droit aujourd'hui.

## Maquettes

Envoyées au club le 25/12/2026, faites avec les vrais écrans et des données fictives : vue d'ensemble et effectif (site et app, avant et après), liste d'un admin (site ; même forme dans l'app). Écarts : dans l'app, les sondages sont restés vides, leur bloc ne change pas ; « Saison 2026-2027 », coupé dans l'app, sera raccourci.
