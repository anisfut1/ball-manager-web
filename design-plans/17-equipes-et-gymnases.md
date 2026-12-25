# Plan 17 : Équipes et Gymnases, et une synchro FFBB qu'un doublon ne casse plus

Dépôts : `ball-manager-back` (e55cc85), `ball-manager-web` (ff88c53), `ball-manager-app` (9e38d8b). Statut : **à valider par Rida, rien n'est codé.** Maquettes envoyées avec ce plan.

## Constat

1. **Un doublon d'équipe arrête toute la synchro FFBB.** La synchro cherche l'équipe par catégorie, sexe et numéro, et n'en attend qu'une (`resolveTeamForEngagement`, `integrations/ffbb/sync.ts`, `maybeSingle()`). Avec deux équipes identiques, la recherche échoue et la synchro entière du club finit en erreur : ni matchs, ni scores, ni classements. Or rien n'empêche ce doublon : aucun contrôle dans l'API (`clubs/routes.ts`), aucune contrainte en base. Lu dans le code, pas constaté en production.
2. **Reclasser une équipe est risqué et rien ne le dit.** Changer la catégorie, le sexe ou le numéro d'une équipe engagée fait qu'à la synchro suivante, la FFBB ne la reconnaît plus : une nouvelle équipe est créée et reçoit les matchs.
3. **Une équipe sans catégorie ne sera jamais reconnue** par la FFBB. L'écran l'affiche comme les autres.
4. **Les formulaires de création passent avant la liste** sur les deux pages du site, alors qu'ils servent rarement.
5. **Du bruit** : « Active » sur chaque équipe, « Aucun conflit » sur chaque indisponibilité, et une phrase sur les coachs dans la page des gymnases.

## Design decision

### Lot 1, API

- **Doublon refusé** à la création et à la modification, équipes désactivées comprises : « L'équipe U15 F a déjà cette catégorie, ce sexe et ce numéro. » (409). Sans catégorie, pas de contrôle : la FFBB ne l'utilise pas.
- **Synchro tolérante** : si un doublon existe déjà, elle prend l'équipe active la plus ancienne, le note au journal et continue.

### Lot 2, site

- **Équipes** : la liste d'abord, dans l'ordre naturel (U9 avant U11, aujourd'hui après U18) ; « À compléter » si la catégorie manque ; équipes désactivées repliées ; « Nouvelle équipe » ouvre une fenêtre. Toucher une équipe ouvre la même fenêtre pour la modifier.
- **Avertissement** si on change catégorie, sexe ou numéro d'une équipe existante : « La FFBB ne reconnaîtra plus cette équipe : à la prochaine synchro, une nouvelle équipe pourrait être créée avec ses matchs. »
- **Gymnases** : les indisponibilités d'abord, avec ce qu'il faut déplacer ; « Ajouter » ouvre le formulaire dans une fenêtre ; puis les gymnases proposés.

### Lot 3, app

- **Équipes** : mêmes mots, « À compléter », équipes désactivées repliées, même avertissement. L'écran Gymnases, déjà organisé ainsi, ne change pas.

## Changes

1. Tests d'abord : doublon à la création et à la modification, équipe désactivée, autre club, sans catégorie, synchro avec doublon existant ; ordre naturel, avertissement, fenêtres au clavier.
2. API : `clubs/routes.ts`, `integrations/ffbb/sync.ts`, `docs/TEAMS.md`. **Aucune migration.**
3. Site : `TeamsManager.tsx`, `VenueClosuresManager.tsx`, `VenuesManager.tsx`, les deux pages, avec la fenêtre existante (`Dialog`).
4. App : `admin/equipes.tsx`.

## Scope

- Exclude : supprimer ou fusionner des équipes (à prévoir à part si vous avez déjà des doublons) ; rattachement des joueurs ; calcul des conflits de gymnase

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les trois dépôts ; captures comparées aux maquettes, à 1280 et 390 px
- Manuel, par Rida : essayer de créer une équipe identique à une autre, lire le refus

## Livraison

Trois PR, dans l'ordre API, site, app. L'app à sa prochaine version.

## Stop conditions

- S'arrêter si la synchro choisit une autre équipe qu'aujourd'hui quand il n'y a pas de doublon.
- S'arrêter si une migration devient nécessaire.
