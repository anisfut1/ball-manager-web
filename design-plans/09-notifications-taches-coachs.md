# Plan 09 : compléter les notifications des tâches de coachs

Dépôt concerné : `anisfut1/ball-manager-back`. Written against: b0e51d8. Statut : **validé par le club, réalisé dans l'API (ball-manager-back#127).**

## Correction de départ

J'avais annoncé que les coachs n'étaient pas prévenus d'une nouvelle tâche. C'est faux : `notifyCoachTask` (`src/modules/push/hooks.ts:256`) envoie déjà « Nouvelle tâche. Le club t'a confié une nouvelle tâche de coach. » au coach désigné, ou à tous les coachs. Ce plan ne traite que ce qui manque.

## Ce qui manque

| # | Constat | Preuve |
| --- | --- | --- |
| 1 | **Une tâche donnée à un autre coach ne le prévient pas.** | `updateTask` (`coach-tasks/service.ts`) n'appelle aucune notification |
| 2 | **Une tâche qui commence plus tard prévient tout de suite.** Le coach touche la notification et ne voit rien : la tâche n'apparaît que la semaine prévue. | `createTask` notifie sans regarder `startWeek` ; `onceState` et `recursOn` la cachent jusque-là |
| 3 | **Aucun rappel** si une tâche n'est pas cochée. | absent de `push/reminders.ts` |
| 4 | **Un admin aussi coach est prévenu de sa propre action**, contre la règle de `docs/PUSH.md`. | `notifyCoachTask` ne reçoit pas l'auteur |

## Design decision

1. **Changement de coach** : le nouveau coach reçoit « Nouvelle tâche ». Changer le titre ou les précisions n'envoie rien. Passer d'un coach à « Tous les coachs » prévient les autres, pas celui qui l'avait déjà.
2. **Tâche à venir** : rien à la création. La notification part le lundi de la semaine de départ, à partir de 8 h, heure du club. Une tâche mensuelle ou d'une semaine sur deux part la première semaine où elle apparaît vraiment.
3. **Un seul rappel par semaine et par coach**, le **vendredi à partir de 18 h**, s'il lui reste au moins une tâche. Il reste le week-end pour la faire. Un rappel groupé, jamais un par tâche.
4. **L'auteur n'est pas prévenu** quand il agit depuis l'espace licencié, où l'API sait qui il est. Depuis l'espace club, un compte admin n'est pas forcément relié à une fiche : comportement inchangé, à signaler dans la documentation.

### Textes (courts, sans nom ni titre de tâche : ils s'affichent sur l'écran verrouillé)

| Cas | Titre | Texte |
| --- | --- | --- |
| Nouvelle, réattribuée ou qui commence | Nouvelle tâche | Le club t'a confié une nouvelle tâche de coach. |
| Rappel, une tâche | Checklist de la semaine | Il te reste 1 tâche de coach à cocher. |
| Rappel, plusieurs | Checklist de la semaine | Il te reste {n} tâches de coach à cocher. |

Toucher la notification ouvre l'accueil du club, où se trouve la checklist, comme aujourd'hui.

## Reuse

- `notify` et sa clé d'idempotence, `runReminders` et `REMINDER_WINDOWS`, `isQuietHour`
- `checklistFor` ou ses règles (`onceState`, `recursOn`) pour compter : une seule définition de « tâche à faire »
- Aucune migration : `notification_outbox.kind` est un texte libre
- App et site inchangés : **pas de nouvelle version sur les stores**

## Changes

1. Tests d'abord : les quatre cas, plus la non-régression sur la création immédiate.
2. `push/hooks.ts` : `notifyCoachTask` reçoit l'auteur éventuel et la liste des coachs à ne pas prévenir.
3. `coach-tasks/service.ts` et `routes.ts` : création (seulement si la tâche est visible cette semaine) ; changement de coach.
4. `push/reminders.ts` : tâches qui commencent (lundi) et rappel du vendredi. Type `COACH_TASK_REMINDER`.
5. `docs/PUSH.md` et `docs/COACH_TASKS.md`.

Clés d'idempotence : `coach-task:{id}` reste valable pour la première annonce ; `coach-task:{id}:{licencieId}` pour une réattribution ; `coach-task-reminder:{licencieId}:{lundi}` pour le rappel.

## Scope

- Exclude : notification à chaque nouvelle semaine pour une tâche récurrente, email, réglage pour couper ces notifications, prévenir l'admin quand un coach a coché, tâche retirée ou supprimée

## Validation

- Heure du club, changement d'heure, silence de 22 h à 7 h
- Coach décoché ou licencié inactif : jamais prévenu par une tâche « Tous les coachs »
- Tâche cochée le vendredi avant 18 h : pas de rappel ; deux passages du cron : un seul rappel
- Réattribuée A → B → A : A n'est pas prévenu deux fois
- `npm run lint`, `npm run typecheck`, `npm test` au vert, nombre de tests avant et après
- Manuel, par le club : donner une tâche d'essai à un coach qui a l'app, puis la donner à un autre

## À savoir

- Il faut l'app installée et les notifications acceptées. Un coach qui utilise seulement le site ne reçoit rien.
- Le passage des rappels dépend de GitHub Actions, toutes les 15 minutes environ : « à partir de 18 h » peut vouloir dire 18 h 20.
- Je n'ai pas vérifié que les envois fonctionnent en production.

## Stop conditions

- S'arrêter si une migration devient nécessaire.
- S'arrêter si un rappel existant (match, table, entraînement) change.
- S'arrêter si un test existant doit changer, sauf ceux de `notifyCoachTask`.

## Livraison

Branche `feat/notifications-taches-coachs`, deux commits (annonces, puis rappel), une PR. Pas de fusion sans accord : la fusion met l'API en production.
