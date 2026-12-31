# Plan 18 : supprimer une équipe vide

Dépôts : `ball-manager-back` (aec6cae), `ball-manager-web` (97588dd), `ball-manager-app` (f7bd869). Statut : **validé par le club le 25/12/2026, avec sa maquette, en ligne.**

## Demande

Pouvoir supprimer une équipe, **seulement si elle n'est pas engagée en championnat et qu'elle est vide** (demande du club, 25/12/2026).

## Constat

- L'API ne sait pas supprimer une équipe : on peut seulement la désactiver.
- En base, supprimer une équipe efface aussi ses engagements, entraînements, convocations et droits de coach, et détache ses matchs et ses joueurs. D'où la règle : rien ne doit y être rattaché.

## Design decision

### Une équipe est vide si elle n'a aucun de ces éléments

Championnat (engagement FFBB), match, joueur rattaché, coach rattaché, entraînement (passé ou à venir), convocation ou demande de présence, lavage des maillots, demande de dérogation, sondage, droit d'accès limité à cette équipe.

Une équipe désactivée suit la même règle.

### Lot 1, API

- `GET …/teams/deletable`, administrateur du club seulement : les équipes vides. À part de la liste des équipes, que tous les écrans lisent.
- `DELETE …/teams/:teamId`, administrateur du club seulement. L'API **vérifie de nouveau** au moment de supprimer : 409 `TEAM_NOT_EMPTY`, « Cette équipe n'est pas vide : elle ne peut pas être supprimée. » Équipe d'un autre club : 404.
- En cas d'erreur de lecture, rien n'est supprimé.

### Lot 2, site

- « Supprimer l'équipe » en bas du panneau, seulement si l'équipe est vide, puis une confirmation. Sinon, aucun bouton.

### Lot 3, app

- Même bouton et même confirmation dans la feuille de l'équipe.

## Changes

1. Tests d'abord : un test par élément rattaché, autre club, coach refusé, équipe devenue non vide entre l'affichage et la suppression, erreur de lecture ; bouton absent ou présent, annulation, refus affiché.
2. API : `clubs/routes.ts`, `contracts/clubs.ts`, `openapi.ts`, `docs/TEAMS.md`. **Aucune migration.**
3. Site : `TeamSheet.tsx`, `lib/api/clubs.ts`. App : `admin/equipes.tsx`, `api/endpoints/admin.ts`.

## Scope

- Exclude : fusionner deux équipes ; supprimer une équipe qui a un historique (la désactiver)

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les trois dépôts ; captures comparées à la maquette
- Manuel, par le club : créer une équipe de test, puis la supprimer ; vérifier qu'une équipe engagée n'a pas le bouton

## Livraison

Trois PR, dans l'ordre API, site, app. L'app à sa prochaine version.

## Stop conditions

- S'arrêter si une donnée rattachée à une équipe n'est pas couverte par la règle.
- S'arrêter si une migration devient nécessaire.
