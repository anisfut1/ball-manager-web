# Plan 19 : Anomalies, des boutons qui marchent et rien de caché

Dépôts : `ball-manager-back` (a4074e7), `ball-manager-web` (f037333), `ball-manager-app` (042d117). Statut : **à valider par Rida, rien n'est codé.** Maquettes envoyées avec ce plan.

## Constat

1. **« Retirer » est refusé par la base.** `issue_dismissals` n'est ouverte qu'au rôle service ; l'API y écrit et la lit avec le compte de l'utilisateur (`issues/routes.ts`). Vérifié sur un PostgreSQL local avec les migrations du dépôt : `new row violates row-level security policy`. L'administrateur voit une erreur, l'anomalie reste.
2. **Les matchs prévus dans un gymnase fermé n'apparaissent jamais dans Anomalies.** Même cause : `club_venue_closures` renvoie zéro ligne. Ils sont visibles dans Réglages → Gymnases, qui lit avec le bon compte.
3. **« Marquer comme vérifié » sur une feuille illisible la fait passer pour publiée**, sans aucune statistique : une feuille en erreur n'a rien enregistré. L'API l'accepte pour n'importe quel match, quel que soit son état.
4. **« Marquer comme vérifié » publie les statistiques** quand la feuille est « à vérifier ». Le bouton ne le dit pas. Il manque dans l'app.
5. **La raison exacte est en bas de la carte**, après un message général (« nécessite une vérification manuelle ») et mêlée à des remarques sans conséquence.
6. **Une anomalie prend un demi-écran** : type, badge, date, phrase et salle répètent la même chose.

Les tests n'ont pas vu les points 1 et 2 : le faux Supabase n'applique pas les droits.

## Design decision

### Lot 1, API

- Lire les fermetures et lire ou écrire les anomalies retirées avec le rôle service, après contrôle du rôle.
- Un test empêche de lire avec le compte de l'utilisateur une table réservée au service.
- `resolve` n'accepte qu'une feuille « à vérifier » : 409 `EMARQUE_NOT_REVIEWABLE` sinon.
- `GET …/issues` ajoute `dismissed`, les anomalies retirées encore valables ; `POST …/issues/restore` en remet une. Pour les administrateurs seulement.
- La clé d'une anomalie FBI contient les horaires : si l'écart change, elle revient, comme annoncé.
- Anomalies de planning triées par date de match.

### Lot 2, site

- **Planning** : le titre dit le problème et le gymnase, une seule fois. Dessous, une ligne par match : heure, équipes, numéro de rencontre, puis à droite le coach, son téléphone et **« Ouvrir le match »**. Le lieu n'est répété sur la ligne que s'il change d'un match à l'autre (équipe qui joue deux fois le même jour). « Retirer » en haut à droite.
- **Feuilles de match** : la raison exacte d'abord, les autres remarques en dessous, en gris ; la salle, le coach et son téléphone restent sur la carte. « Ouvrir et vérifier » (le match, onglet e-Marque), puis « Publier quand même » avec confirmation (« Les statistiques seront visibles par tout le club »). Feuille illisible : « Ouvrir le match » et « Relancer ». Pas de « Retirer » : une feuille se vérifie, se publie ou se relance.
- **Horaire ou salle différents sur FBI** : les deux valeurs dans le titre, puis le match sur une ligne comme dans Planning.
- **Retirées** : liste repliée, avec « Remettre ».

### Lot 3, app

- Mêmes groupes, mêmes boutons, mêmes confirmations.

### Rien ne disparaît

Tout ce que la page permet aujourd'hui reste possible : ouvrir chaque match, appeler le coach, lire la salle et le numéro de rencontre, retirer une anomalie de planning ou d'horaire. Seul « Retirer » sur une feuille de match part, remplacé par « Publier quand même » ou « Relancer ».

## Changes

1. Tests d'abord : droits des tables, refus sur une feuille illisible ou déjà publiée, retirer puis remettre, coach refusé, clé FBI qui change, tri ; lien vers chaque match dans chaque groupe ; confirmation et erreurs à l'écran.
2. API : `issues/routes.ts`, `contracts/issues.ts`, `openapi.ts`, docs. **Aucune migration.**
3. Site : `admin/issues/page.tsx` et ses boutons. App : `admin/anomalies.tsx`.

## Scope

- Exclude : la page Dérogations ; les règles qui détectent un conflit ; la lecture des feuilles

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les trois dépôts ; retrait et fermetures rejoués sur PostgreSQL ; captures comparées aux maquettes
- Manuel, par Rida : retirer une anomalie, la remettre

## Livraison

Trois PR, dans l'ordre API, site, app. L'app à sa prochaine version. Le compteur de Suivi peut augmenter : les fermetures de gymnase y seront enfin comptées.

## Stop conditions

- S'arrêter si une version de l'app déjà installée ne peut plus afficher les anomalies.
- S'arrêter si une migration devient nécessaire.
