# Plan 13 : stats plus rapides, et voir si tout tourne

Dépôts : `ball-manager-back` (b656814), puis `ball-manager-web` (783eff3). Statut : **validé par le club le 25/12/2026, en ligne.**

## Constat

1. **Les stats attendent encore GitHub.** Le poste du club télécharge les feuilles e-Marque depuis FBI, mais leur lecture (`/internal/cron/emarque-parse`) est lancée par GitHub, donc toutes les 5 à 13 heures en pratique (plan 12), ou par le bouton de la page Intégrations.
2. **Une panne ne se voit pas.** GitHub a passé deux mois à 5 à 13 heures au lieu de 15 minutes sans que rien ne l'indique. De même, si le poste du club est éteint, aucun écran ne le dit : les dérogations et les feuilles e-Marque attendent. La page Suivi → Synchronisation montre les dernières synchros, pas ce qui est arrêté.

FBI lui-même n'est pas en cause : c'est le poste du club qui s'en charge, à un rythme déjà réglé pour éviter les blocages. **Ce plan n'y touche pas.**

## Design decision

### Lot 1, API : lire les feuilles toutes les 10 minutes

L'horloge du plan 12 lance aussi la lecture. Aucun contact avec FBI : le document est déjà téléchargé. Au plus 3 feuilles par passage, comme aujourd'hui, et une feuille n'est jamais lue deux fois en même temps (réservation en base existante).

### Lot 2, API et site : « État des services »

En haut de Suivi → Synchronisation :

```text
État des services
┌───────────────────────────────────────────────────────┐
│ ● Rappels           Dernier passage il y a 3 min      │
│ ● Calendrier FFBB   Dernière synchro il y a 40 min    │
│ ▲ Poste du club     Pas de nouvelles depuis 6 h       │
│                     Dérogations et feuilles e-Marque  │
│                     en attente : 4                    │
│ ● Stats e-Marque    Aucune feuille en attente         │
└───────────────────────────────────────────────────────┘
```

| Service | Alerte si |
| --- | --- |
| Rappels | aucun passage depuis 20 min |
| Calendrier FFBB | aucune synchro réussie depuis 3 h, hors 22 h à 9 h |
| Poste du club | aucune nouvelle depuis 45 min **et** du travail attend |
| Stats e-Marque | une feuille attend depuis plus de 1 h |

Chaque alerte dit quoi faire, par exemple « Vérifiez que le Mac du club est allumé ». Une pause des rappels est affichée comme une pause, pas comme une panne.

## Changes

1. Tests d'abord, dans les deux lots.
2. Lot 1 : lecture extraite dans `src/jobs/scheduled-passes.ts`, ajoutée à `src/clock-tasks.ts` ; documentation.
3. Lot 2, API : l'horloge note son dernier passage dans `platform_settings` (table existante, **aucune migration**) ; route `GET /v1/clubs/{clubId}/services-status`, réservée au `club_admin`, qui ne renvoie que des dates, des nombres et un état. Aucun appel à FBI ni à la FFBB.
4. Lot 2, site : `ServicesStatus.tsx` ; si la route ne répond pas, un message à cet endroit et le reste de la page fonctionne.

## Scope

- Exclude : rythme et connexions FBI ; programme du poste du club ; envoi d'une alerte par email ou notification (possible ensuite, une fois les seuils éprouvés) ; app mobile

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les deux dépôts
- Lot 1 : vérifier que l'API répond normalement pendant une lecture, qui est un calcul lourd
- Manuel, par le club : éteindre le programme du poste du club, attendre 45 min avec une demande en attente, voir l'alerte

## Stop conditions

- S'arrêter si la lecture d'une feuille ralentit l'API de façon visible.
- S'arrêter si une migration ou un changement du poste du club devient nécessaire.
