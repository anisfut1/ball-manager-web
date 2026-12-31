# Plan 11 : mettre les rappels en pause depuis l'app

Dépôt : `ball-manager-app` (4a20e23). Statut : **validé par le club le 25/12/2026, en ligne.**

## Constat

- La pause (plan 10) se règle seulement sur le site : Réglages → Club → « Pause des rappels ».
- L'app a déjà l'écran correspondant (`admin/reglages.tsx`, titre « Club ») et la même connexion administrateur.
- L'API est prête : `GET|PUT|DELETE /v1/clubs/{clubId}/reminders-pause`. **Aucun changement dans l'API ni sur le site.**

## Design decision

1. **Même place et mêmes mots que le site** : une partie « Pause des rappels » dans Administration → Club, sous « Apparence ».
2. **La pause a son propre bouton**, séparé de « Enregistrer ». La partie est placée après ce bouton, pour qu'on ne confonde pas les deux.
3. **Une pause en cours se voit dès l'accueil de l'administration** : la ligne « Club » affiche « Rappels en pause, reprise le 4 janvier » à la place de son sous-titre. On évite ainsi d'oublier une pause.

### Écran

```text
Pause des rappels
┌──────────────────────────────────────┐
│ Rappels en pause, reprise le lundi   │
│ 4 janvier                            │
│ Les convocations et les matchs       │
│ déplacés ou annulés sont toujours    │
│ envoyés.                             │
└──────────────────────────────────────┘
Début de la pause     vendredi 25 décembre  ›
Reprise le            lundi 4 janvier       ›
Les rappels repartent ce jour-là
[ Modifier la pause ]
[ Reprendre maintenant ]
```

- Toucher une date ouvre le calendrier déjà utilisé pour les indisponibilités des gymnases.
- Sans pause : pas de bandeau, un seul bouton « Mettre en pause ».
- Pause programmée : « Pause prévue du …, reprise le … » et « Annuler la pause ».
- Lecture impossible : message et « Réessayer » dans cette partie seulement ; le reste de l'écran fonctionne.

## Reuse

- `DayPicker` (`features/admin/DayPicker.tsx`), exemple : `admin/gymnases.tsx`
- `Banner`, `Button`, `Card`, `SectionHeader`, `ErrorState`, `humanMessage`

## Changes

1. Tests d'abord : poser, modifier, reprendre, annuler, refus de l'API affiché, lecture impossible, ligne « Club » avec et sans pause.
2. Types de l'API régénérés ; `adminApi.reminderPause`, `setReminderPause`, `endReminderPause` ; clé de cache.
3. `src/features/admin/ReminderPauseSection.tsx`, ajouté à `admin/reglages.tsx`.
4. `admin/index.tsx` : sous-titre de la ligne « Club ».

## Scope

- Exclude : pause par équipe ou par personne ; vacances scolaires automatiques ; accès par un licencié « admin de l'espace public » sans compte administrateur, comme sur le site ; numéro de version et publication sur les stores

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert
- Manuel, par le club, sur téléphone : poser une pause dans l'app, la voir sur le site, la retirer sur le site, la voir disparaître dans l'app après actualisation

## Livraison

Branche `feat/pause-des-rappels`, une PR. Visible par les utilisateurs **à la prochaine version de l'app seulement**, avec les plans 05 et 07. D'ici là, le site suffit.

## Stop conditions

- S'arrêter si une dépendance doit être ajoutée.
- S'arrêter si l'enregistrement des autres réglages du club doit changer.
