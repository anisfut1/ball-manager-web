# Plan 07 : gérer les tâches des coachs dans l'app

Dépôt concerné : `anisfut1/ball-manager-app`. Written against: 76457a8. Statut : **à valider par Rida, rien n'est codé.**

## Evidence chain

- Surface : Administration → Organisation → Tâches coachs
- Problem : la ligne ouvre le site, où l'admin peut devoir se reconnecter. C'est la seule partie du menu Administration du site sans écran dans l'app. Les coachs, eux, cochent déjà leurs tâches dans l'app (`CoachChecklist.tsx`).
- Design evidence : écran du site `features/coach-tasks/CoachTasksManager.tsx` ; écran de l'app `admin/equipes.tsx` (liste, puis feuille de modification)
- API : routes déjà dans le contrat généré, rien à créer côté `ball-manager-back`
  - `GET|POST /v1/clubs/{clubId}/coach-tasks`
  - `PATCH|DELETE /v1/clubs/{clubId}/coach-tasks/{taskId}`
  - `GET /v1/clubs/{clubId}/coach-tasks/history`
- Uncertainty : aucune

## Design decision

Mêmes fonctions que le site, avec des gestes de téléphone.

1. **Liste d'une semaine.** Flèches semaine précédente / suivante, « Revenir à cette semaine » si besoin. Deux blocs : « À faire cette semaine », « Pas cette semaine ».
2. **Une carte par tâche.** Titre, précisions, pour qui, récurrence, « 2/3 fait », puis une ligne par coach, cochée ou non. L'admin voit l'état, il ne coche pas à la place du coach, comme sur le site.
3. **Toucher une carte ouvre une feuille** : modifier, ou supprimer après confirmation. Le site met trois petites icônes par carte, trop serrées pour le doigt.
4. **Semaine de départ avec des flèches**, pas un calendrier : une tâche porte toujours sur une semaine entière.
5. **Historique** en bas : qui a coché ou décoché, jour et heure, filtre par coach.

### Textes

- Titre : « Tâches coachs ». Vouvoiement, écran réservé aux admins.
- Vide : « Aucune tâche » / « La première tâche créée apparaîtra dans la checklist de la semaine des coachs concernés »
- Aucun coach dans le club : « Cochez « Coach » sur les fiches concernées, dans la liste des joueurs du site, pour qu'ils reçoivent leur checklist. »
- Suppression : « La tâche disparaît de la checklist des coachs, avec l'historique de ce qui a été coché. »
- Une seule fois : « Elle reste dans la checklist tant que le coach ne l'a pas cochée. »

## Reuse

- `AdminScreen`, `Card`, `Badge`, `Sheet`, `TextField` (`multiline`), `Button`, `Banner`, `EmptyState`, `ErrorState`, `ListRow`
- `adminCall` ; `weekRangeLabel` de `features/home/coach-week.ts`
- `ChoiceGroup` pour « Pour qui » et « Récurrence » s'il passe à la ligne avec beaucoup de coachs ; sinon une liste à cocher dans la feuille
- Aucun nouveau paquet, aucun module natif

## Changes

### Lot 1 : liste, création, modification, suppression

1. Tests d'abord : `coach-tasks-screen.test.tsx` et tests de `shiftWeek`, passages d'année compris.
2. `api/endpoints/admin.ts` : `coachTasks`, `createCoachTask`, `updateCoachTask`, `deleteCoachTask`. `queryKeys.ts` : `adminCoachTasks(slug, week)`.
3. `features/home/coach-week.ts` : `shiftWeek`.
4. Écran `admin/taches-coachs.tsx`. Après une modification, recharger la semaine affichée et la checklist du coach (`coachChecklist`), si l'admin est aussi coach.
5. `admin/index.tsx` : la ligne ouvre cet écran ; sous-titre « Checklist de la semaine de chaque coach ».

### Lot 2 : historique

6. `coachTaskHistory` et une feuille « Historique des coches », filtre par coach, dates dans le fuseau du club.

### Site, petite correction à part

7. `ball-manager-web`, `CoachTasksManager.tsx` : l'avis « Aucun coach » tutoie encore (« Coche « Coach »… »). Oubli du plan 04a. Tournure neutre, car l'écran est partagé avec l'espace licencié.

## Scope

- Verify : checklist du coach sur l'accueil de l'app, inchangée ; mêmes données que le site
- Exclude : gestion par un licencié « admin de l'espace public » sans compte administrateur (possible sur le site, routes `/v1/public/…/coach-tasks/admin`) ; notification aux coachs ; cocher à la place d'un coach ; `ball-manager-back`

## Validation

- Cas testés : semaine vide, aucun coach, coach retiré (« Licencié non coach »), erreur de l'API à la lecture et à l'enregistrement (saisie conservée), suppression annulée, titre vide refusé, 160 caractères au plus pour le titre et 1000 pour les précisions
- `npm run lint -- --max-warnings 0`, `npm run typecheck`, `npm test` : au vert, nombre de tests avant et après
- Manuel, par Rida, sur iPhone et Android : créer, modifier, supprimer une tâche d'essai, puis la retrouver sur le site ; clavier ouvert dans la feuille ; texte agrandi

## Livraison

- Branche `feat/admin-taches-coachs`, deux commits (un par lot), une PR
- **À publier avec le plan 05** : attendre cette fusion évite deux versions sur les stores

## Stop conditions

- S'arrêter si l'API refuse ces routes à la session admin de l'app.
- S'arrêter si un module natif devient nécessaire.
- S'arrêter si un test existant doit changer, sauf la ligne « Tâches coachs » de `admin-home-screen.test.tsx`.

## Design documentation

- `docs/MOBILE_PARITY_MATRIX.md`, dans la même PR : Tâches coachs devient un écran natif
