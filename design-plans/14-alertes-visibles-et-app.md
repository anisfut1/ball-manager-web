# Plan 14 : voir une panne sans la chercher, sur le site et dans l'app

Dépôts : `ball-manager-web` (23992ad) et `ball-manager-app` (144ca78). Statut : **validé par le club le 25/12/2026, en ligne.** Aucun changement dans l'API : `GET /v1/clubs/{clubId}/services-status` est en production (plan 13).

## Constat

1. **L'alerte est cachée.** « État des services » n'est visible que si l'on ouvre Suivi → Synchronisation. Les onglets Anomalies et Dérogations FBI ont un compteur, pas Synchronisation.
2. **L'app n'en dit rien.** Son écran Synchronisation montre les dernières synchros, pas ce qui est arrêté.
3. **Onze cases, presque toutes à zéro.** Sur le site comme dans l'app, « Matchs par statut e-Marque » montre 11 statuts internes, dont « Document découvert », « Téléchargement en cours » et « Téléchargé », qui ne disent pas s'il y a quelque chose à faire.

## Design decision

### Lot 1, site

- **Compteur sur l'onglet Synchronisation** : nombre de services « À vérifier », rien s'il n'y en a pas. Il s'ajoute au nombre affiché à côté de « Suivi » dans le menu, comme les anomalies et les dérogations.
- **Quatre cases au lieu de onze** :

| Case | Statuts regroupés |
| --- | --- |
| Stats importées | Importé |
| En attente | En attente de traitement, En attente du document FBI, Document découvert, Téléchargement en cours, Téléchargé, Traitement en cours |
| À vérifier | Erreur de traitement, En cours de vérification |
| Sans feuille | Pas de feuille e-Marque |

« Non concerné » disparaît d'ici : ces matchs n'attendent rien. Le détail match par match reste dans l'onglet Stats.

### Lot 2, app

- **Administration → Synchronisation** : le même bloc « État des services » en haut, mêmes mots, mêmes consignes, puis les mêmes quatre cases.
- **Accueil de l'administration** : la ligne « Synchronisation » affiche « À vérifier : ordinateur du club » et un compteur en cas d'alerte.

## Reuse

- Site : `SuiviCount.tsx`, `suivi-tab-counts.tsx`, `ServicesStatus.tsx`
- App : `Badge`, `Card`, `ListRow`, compteurs `IssuesRow` et `DerogationsRow` de `admin/index.tsx`

## Changes

1. Tests d'abord dans les deux lots.
2. Site : compteur, regroupement, documentation. Une seule lecture de l'état des services par page, partagée entre le bloc, l'onglet et le menu.
3. App : types régénérés, `adminApi.servicesStatus`, `ServicesStatusSection.tsx`, accueil de l'administration.

## Scope

- Exclude : alerte par email ou notification, à décider après quelques semaines d'usage, quand on saura si les seuils sont justes ; onglet Stats ; statuts affichés sur la fiche d'un match ; seuils d'alerte ; numéro de version et stores

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` au vert dans les deux dépôts ; rendu du site vérifié à 1280 et 390 px
- Une lecture impossible de l'état n'affiche aucun compteur et ne bloque ni le menu ni la page

## Livraison

Deux PR indépendantes. Le lot 2 sera visible à la prochaine version de l'app, avec les plans 05, 07 et 11.

## Stop conditions

- S'arrêter si le compteur ralentit l'affichage du menu.
- S'arrêter si l'API doit changer.
