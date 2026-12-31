# Plan 12 : envoyer les rappels à l'heure

Dépôt : `ball-manager-back` (2ae710f). Statut : **validé par le club le 25/12/2026, en ligne.**

> Précisions à la réalisation : la synchro FFBB d'un club a lieu au plus une fois par heure (réglage existant), et l'horloge ne la lance pas entre 22 h et 7 h, pour ne pas notifier un score la nuit.

## Constat

Les rappels automatiques sont calculés quand GitHub appelle `/internal/cron/push`. Le réglage dit « toutes les 15 minutes » (`.github/workflows/fbi-frequent-sync.yml`), mais GitHub ne le respecte pas : ses tâches planifiées sont retardées ou sautées.

Mesuré sur les 300 derniers passages (19 octobre au 25 décembre 2026) :

- depuis fin octobre, **5 à 13 heures entre deux passages** (médiane par semaine), jusqu'à 26 heures ;
- tous les passages lancés par l'horaire ont réussi : rien ne signalait le problème.

Un rappel ne part que si un passage tombe dans sa fenêtre. Simulation avec les vrais horaires de passage, du 26 octobre au 24 décembre, sur des heures de séance et de match types :

| Rappel | Fenêtre | Aurait pu partir |
| --- | --- | --- |
| Entraînement du jour | 3 h à 45 min avant | **21 %** |
| Table de marque, juste avant | 2 h 15 à 30 min avant | **26 %** |
| Match du lendemain | 24 h à 2 h avant | 92 % |
| Checklist des coachs (plan 09) | vendredi, 18 h à 22 h | 6 vendredis sur 8 |

Ce sont des estimations, pas un comptage des envois réels, que seule la base contient. Les notifications sur action (convocation, tâche créée) partent tout de suite et ne sont pas touchées. La synchro FFBB dépend du même passage : scores et matchs déplacés arrivent avec le même retard.

## Design decision

**L'API donne elle-même l'heure.** Depuis le 24 décembre, elle tourne en permanence sur Railway : elle peut lancer les rappels toutes les 5 minutes, sans service extérieur ni coût ajouté.

- Écarté, cron Railway : un second service à créer et à surveiller dans le tableau de bord.
- Écarté, cron Supabase : le secret de l'API à stocker dans la base.
- **GitHub reste en secours**, inchangé.

### Garde-fous

1. Actif seulement en production Railway (`RAILWAY_ENVIRONMENT_NAME=production`) : jamais en local, en CI, sur un environnement d'essai ni sur Vercel.
2. Un passage à la fois ; le suivant attend la fin du précédent.
3. Une erreur est journalisée et n'arrête ni l'API ni l'horloge.
4. À l'arrêt du serveur, plus de nouveau passage ; celui en cours finit.
5. Pas de doublon si GitHub passe en même temps : la clé de chaque notification est unique en base. L'historique des relances doit suivre la même règle, à vérifier par un test.

## Changes

### Lot 1, rappels

1. Tests d'abord : intervalle, pas de chevauchement, erreur, arrêt, inactif hors production, deux passages simultanés → un seul envoi et une seule ligne d'historique.
2. `src/scheduler.ts` : l'horloge. `src/container-server.ts` : démarrage après l'écoute, arrêt avec le serveur.
3. `src/api/internal/index.ts` : le travail de `/cron/push` extrait dans une fonction, appelée par la route et par l'horloge.
4. `docs/RAILWAY.md`, `docs/PUSH.md`, `docs/DEPLOYMENT.md` : fréquence réelle de GitHub et rôle de l'horloge.

### Lot 2, synchro FFBB

5. Même horloge pour `/cron/ffbb`, toutes les 15 minutes. Déjà protégée : un club n'est synchronisé que s'il est dû, avec un verrou, et la route s'efface si le poste du club s'en charge.

## Ce qui change pour le club

**Les licenciés recevront nettement plus de rappels qu'aujourd'hui**, puisque la plupart de ceux d'avant-match et d'avant-séance ne partaient pas. C'est le fonctionnement prévu, mais prévenez les coachs. La pause jusqu'au 4 janvier laisse le temps de le faire.

## Scope

- Exclude : **tout ce qui contacte FBI** (dérogations, feuilles e-Marque), qui garde son rythme actuel : l'accélérer pourrait faire bloquer l'accès par la FFBB ; textes et fenêtres des rappels ; crons Vercel

## À vérifier par le club dans Railway

- Mise en veille automatique (« Serverless » ou « App Sleeping ») **désactivée** : sinon l'horloge s'arrête avec l'API
- Un seul exemplaire du service (« Replicas : 1 »)

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert ; image Railway construite et démarrée par la CI
- En production, à partir du 4 janvier : une ligne de journal par passage qui envoie quelque chose ; le club confirme un rappel de séance reçu à l'heure

## Stop conditions

- S'arrêter si une migration devient nécessaire.
- S'arrêter si un passage peut envoyer deux fois le même rappel.
