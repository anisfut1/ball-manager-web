# Plan 10 : mettre les rappels en pause pendant les vacances

Dépôts : `ball-manager-back` (b0e51d8), puis `ball-manager-web` (520c630). Statut : **validé par le club le 25/12/2026, en ligne.**

> Écart à la réalisation : une table `club_reminder_pauses` et une route `/v1/clubs/{clubId}/reminders-pause`, au lieu de deux colonnes dans `clubs` et d'un champ dans `ClubDto`. La connexion et l'app actuelle ne dépendent ainsi ni de la migration ni d'un nouveau champ.

## Demande

« Pouvoir mettre en pause les notifications, là jusqu'au 4 janvier on est en vacances par exemple. »

## Constat

- Tous les rappels automatiques passent par une seule fonction, `runReminders` (`push/reminders.ts`). La mettre en pause est sûr et simple.
- Les autres notifications suivent l'action d'une personne, ou un match déplacé par la FFBB. Les couper cacherait une information importante.
- Aucun réglage de ce type n'existe : il faut deux dates dans la table `clubs`, donc une **migration**.

## Design decision

1. **Une pause a un début et une date de reprise.** « Reprise le 4 janvier » veut dire : rien jusqu'au 3 inclus, tout repart le 4 à 7 h, heure du club. C'est plus clair que « jusqu'au 4 ». On peut la programmer à l'avance.
2. **Un seul réglage pour tout le club**, posé par un `club_admin` dans Réglages → Club, partie « Pause des rappels ».

### Ce qui s'arrête et ce qui continue

| En pause | Toujours envoyé |
| --- | --- |
| Rappel de match, de table, d'entraînement | Match déplacé, annulé ou reporté |
| Relance des convocations et entraînements sans réponse | Convocation envoyée ou modifiée |
| Table de marque incomplète | Séance modifiée ou annulée |
| Relance automatique d'un sondage | Relance envoyée à la main par un coach |
| Annonce d'une tâche qui commence, rappel du vendredi (plan 09) | Nouvelle tâche créée à la main, dérogations, demandes d'accès |

### À la reprise

- Un rappel sauté n'est pas renvoyé : son match ou sa séance est passé.
- **Exception, les tâches de coachs** dont la première semaine tombe pendant la pause : annoncées à la reprise, sinon le coach ne les verrait jamais signalées.
- Il n'y a rien à faire pour reprendre. « Reprendre maintenant » arrête la pause avant la date.

### Écran

- Sans pause : deux dates et « Mettre en pause ».
- Pause en cours ou programmée : un bandeau « Rappels en pause jusqu'au lundi 4 janvier », ce qui est toujours envoyé, « Modifier la pause », « Reprendre maintenant ».
- Erreurs : reprise avant le début ou déjà passée, pause de plus de 3 mois (évite un oubli).

## Changes

### Lot 1, API

1. Tests d'abord : veille, premier jour, dernier jour, jour de reprise à 6 h 59 et 7 h, changement d'heure, deux clubs dont un seul en pause, notifications immédiates inchangées, tâche qui commence pendant la pause.
2. Migration `clubs.reminders_paused_from` et `clubs.reminders_resume_on` (dates, vides par défaut), avec contrôle de l'ordre et droit de modification limité à ces colonnes. Aucune donnée existante modifiée.
3. Contrat : `remindersPause: { from, resumeOn } | null` dans `ClubDto` et `UpdateClubDto`.
4. `runReminders` : un club en pause est sauté, comme la nuit.
5. `docs/PUSH.md`.

### Lot 2, site

6. Types régénérés, `ReminderPauseForm.tsx`, partie dans Réglages → Club, tests, documentation.

## Scope

- Exclude : pause par équipe ou par personne ; emails ; réglage dans l'app (possible ensuite dans Administration → Club, avec une nouvelle version) ; dates de vacances scolaires automatiques

## Ordre de mise en service

1. **Le propriétaire applique la migration** sur Supabase. Je n'ai pas accès à la base.
2. Fusion de l'API, puis du site.
3. Le club pose la pause : reprise le 4 janvier.
4. Fusion de la PR 127 (rappel du vendredi), adaptée à la pause.

**D'ici là, les rappels actuels continuent de partir**, s'il y a des matchs ou des entraînements au calendrier. La PR 127 reste ouverte, donc aucun rappel de tâche ne part ce soir.

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les deux dépôts
- L'API démarre et répond même si la pause est vide ; l'app actuelle, qui ignore ce champ, n'est pas touchée
- Manuel, par le club : poser une pause, vérifier le bandeau, la retirer

## Stop conditions

- S'arrêter si une notification immédiate change.
- S'arrêter si la migration doit modifier des données existantes.
- S'arrêter si l'app actuelle refuse le nouveau champ.
