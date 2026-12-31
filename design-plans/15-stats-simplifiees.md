# Plan 15 : Suivi → Stats, voir d'abord ce qui demande une action

Dépôts : `ball-manager-web` (c04d608) et `ball-manager-app` (13d0b19). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

> Précisions à la réalisation : le résultat du dernier essai reste affiché sous chaque match, car la fiche du match ne le montre pas ; « Relancer » reste possible partout où il l'était, donc aussi en attente et publiées.

 Aucun changement dans l'API.

## Constat

1. **Tout a le même poids.** Une grande carte par match joué de la saison, même quand les stats sont publiées. Avec 28 matchs, la page fait 6 650 px de haut sur ordinateur et 7 700 px sur téléphone.
2. **Un mode d'emploi de cinq points passe avant les matchs.**
3. **Il contient des erreurs :**

| Affiché | Réalité |
| --- | --- |
| Match joué « vérifié toutes les 15 min » | Une synchro FFBB par heure et par club (`FFBB_SYNC_INTERVAL_MINUTES = 60`) |
| Feuille lue « dans la foulée, les plus anciens d'abord » | Lue toutes les 10 min, les plus récentes d'abord |
| Feuille cherchée « toutes les 15 min pendant 6 h » (site et app) | Au plus une feuille par heure, par l'ordinateur du club, pour ne pas être bloqué par FBI |
| « Relancer » : « Essai au prochain passage (moins de 15 min) » (site et app) | 10 min si la feuille est déjà téléchargée, sinon plusieurs heures possibles |

## Design decision

Quatre groupes, dans l'ordre de ce qui demande une action :

| Groupe | Contenu | Au départ |
| --- | --- | --- |
| **À vérifier** | Une carte par match : la raison, « Vérifier le match », « Relancer » | Toujours visible |
| **En attente** | Une ligne par match : prochain essai, ou « Lecture en cours » | Ouvert |
| **Sans feuille** | Une ligne par match, avec « Relancer » | Replié |
| **Publiées** | Une ligne par match ; signale les joueurs non rattachés | Replié |

- Rien à vérifier : « Rien à vérifier, tout est à jour » à la place des cartes.
- Un groupe vide est masqué.
- Avec les mêmes 28 matchs, la page fait environ 1 070 px sur ordinateur et 1 260 px sur téléphone.

### Textes

- Introduction : « Les feuilles e-Marque arrivent toutes seules. Seuls les matchs « À vérifier » ont besoin de vous. »
- « Comment ça marche », replié en bas de page :
  1. Le match passe « joué » sur la FFBB, vérifiée environ toutes les heures en journée.
  2. L'ordinateur du club cherche la feuille sur FBI pendant 7 jours, une feuille par heure au plus.
  3. La feuille est lue, puis contrôlée : scores, points des joueurs, numéros de maillot. Si un contrôle échoue, rien n'est publié et le match passe « À vérifier ».
- Après « Relancer » : « Relance enregistrée. La feuille sera relue ou cherchée de nouveau dans les prochaines heures. »

## Changes

1. Tests d'abord : groupes, ordre, groupe vide masqué, rien à vérifier, joueurs non rattachés, textes de relance.
2. Site : `StatsGroups.tsx`, `stats/page.tsx`, `RelaunchEmarqueButton.tsx`, documentation.
3. App : `admin/stats.tsx`, mêmes groupes et mêmes mots.

## Scope

- Exclude : contrôles avant publication ; rythme FBI ; fiche d'un match ; ajout d'un compteur sur l'onglet Stats, car ces matchs sont déjà comptés dans Anomalies

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert ; captures du site à 1280 et 390 px et de l'app, comparées aux maquettes
- Clavier : chaque groupe s'ouvre et se ferme avec Entrée

## Livraison

Deux PR. Le site est visible dès la fusion, l'app à sa prochaine version.

## Stop conditions

- S'arrêter si une information utile aujourd'hui disparaît sans rester sur la fiche du match.
- S'arrêter si l'API doit changer.
