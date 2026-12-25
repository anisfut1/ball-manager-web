# Plan 24 : page Planning, savoir qui va où cette semaine

Dépôts : `ball-manager-web` (f728b4f), `ball-manager-app` (3954954). Aucun changement d'API. Statut : **à valider, avec ses maquettes.**

Écrans : `/public/{club}/planning`, `/c/{club}/planning` et l'écran Planning de l'app. Le même composant sert à l'onglet Planning d'une équipe : il change aussi. Les pages Entraînements viennent dans le plan suivant.

## Constat

1. **Un match reporté s'affiche comme un match normal**, sur le site et dans l'app : seul « annulé » est lu (`PlanningEventCard`, `EventCard`). Vu sur les vrais écrans, données fictives. Un forfait n'est pas signalé non plus.
2. **App : un entraînement à plus de 14 jours, ou passé, s'ouvre sur « Séance introuvable »** pour une famille. La fiche ne cherche que dans les 14 jours de l'accueil. Même trouvée sans réponse attendue, la séance s'affiche sans date ni heure. Lu dans le code, pas constaté sur un téléphone.
3. **Avec plusieurs enfants, tout est mélangé** : rien ne dit de qui il s'agit, et on ne peut pas ne voir qu'une équipe.
4. **Adversaires et gymnases en capitales** (« SETE OUEST BC »), alors que l'Accueil et Matchs les écrivent normalement.
5. **L'équipe est en petit** ; le titre répète « Entraînement ».
6. Rien ne ramène à cette semaine, et une semaine vide ne dit pas quand est le prochain rendez-vous.
7. Site : ouvrir un match puis revenir ramène à la semaine en cours, filtres perdus. En cas de panne, pas de « Réessayer » (l'app l'a).
8. Site, espace public : un coach ne peut pas ouvrir sa séance depuis le planning ; il le peut depuis l'Accueil et dans l'app.
9. App, téléphone de 390 px : « Entraînements » est coupé en deux dans le filtre.
10. Espace club : une carte par rendez-vous, la semaine de tout le club est très longue.

## Design decision

### Un rendez-vous, une ligne, comme sur l'Accueil

- Une carte par jour, une ligne par rendez-vous (`AgendaRow`, déjà utilisé par « Mon agenda ») : heures de début et de fin, icône, « U13 F contre Sete Ouest BC » ou « Entraînement U13 F », puis domicile ou extérieur et le lieu.
- **Reporté, annulé, forfait** : badge ; heure barrée pour un report ou une annulation. Au-dessus de la liste, seulement s'il y en a : « 1 match reporté, 1 entraînement annulé cette semaine ».
- Le jour en cours commence par « Aujourd'hui ». Les autres jours disent « N rendez-vous » à partir de deux.
- Ordinateur, espace club : les jours sur deux colonnes.

### Savoir pour qui

- Quand l'appareil suit plusieurs personnes, le prénom est écrit devant le lieu. Un coach voit « Tu coaches ». Une seule personne sans équipe coachée : rien de plus.
- **« Équipes »** (espace public et app, à partir de deux équipes) : un bouton par équipe, avec le prénom s'il y a plusieurs personnes. Un second appui l'enlève. Rien n'est filtré d'office. L'espace club garde sa liste « Toutes les équipes ».
- **« Réponse attendue »** sur un rendez-vous qui attend une réponse, d'après « À faire ». Entraînement : le site ouvre l'Accueil, l'app ouvre la séance avec les réponses. Match : ouvre le match. L'Accueil ne demande que les entraînements les plus proches (3 par personne, 14 jours) : au-delà, pas de badge.

### Se déplacer

- « Cette semaine » : un bouton dès qu'on en est sorti.
- Semaine vide : « Prochain rendez-vous : mardi 12 janvier », qui y mène ; recherché sur les 120 jours suivants, et seulement si la semaine est vide. Aucun : pas de bouton.
- Site : semaine et filtres dans l'adresse, donc gardés au retour et partageables.

### Ouvrir

- Site, coach : toucher un entraînement de son équipe ouvre la séance, comme depuis l'Accueil.
- App : une séance hors des 14 jours s'ouvre avec son jour, ses heures et son lieu.

### Rien ne disparaît : relevé des écrans actuels, élément par élément

| Aujourd'hui | Ensuite |
|---|---|
| Titre et phrase d'introduction | Identiques |
| Semaine précédente et suivante, même vides | Identiques |
| « Cette semaine », « Semaine prochaine », « Semaine du … », et les dates | Identiques |
| Tout, Matchs, Entraînements | Identique ; mot entier dans l'app |
| Espace club : « Toutes les équipes » | Identique, sur la même ligne que le filtre |
| Un titre par jour, dans l'ordre | Identique, « Aujourd'hui » en plus |
| Heure de début et de fin | Identiques |
| Icône de match ou d'entraînement | Identique |
| « Match contre … » | **Changé** : « U13 F contre … », avec l'icône de match |
| « Entraînement » et l'équipe en dessous | « Entraînement U13 F » |
| Domicile ou Extérieur ; lieu | Identiques, sans capitales |
| Annulé : badge et texte barré | Identique |
| Toucher un match l'ouvre | Identique |
| Espace club, coach ou admin : toucher un entraînement ouvre la séance | Identique ; ajouté à l'espace public pour un coach |
| App : toucher un entraînement ouvre la séance | Identique, et marche pour toutes les semaines |
| Espace club : « Planifier les entraînements » | Identique |
| « Rien de prévu cette semaine » et le détail selon le filtre | Identique, prochain rendez-vous en plus |
| « Planning indisponible » ; « Réessayer » (app) | Identique ; ajouté sur le site |
| Non reconnu : invitation à se connecter | Identique |
| App : tirer pour actualiser | Identique |
| Onglet Planning d'une équipe | Mêmes lignes ; ni prénom ni filtre d'équipe |

## Changes

1. Un test par ligne du relevé, passé d'abord sur les écrans actuels (premier commit de chaque dépôt).
2. Site : `PlanningView.tsx`, `PublicPlanningApp.tsx`, `ClubPlanningApp.tsx`, `AgendaRow.tsx`. App : `WeekPlanning.tsx`, `planning-model.ts`, `AgendaRow.tsx`, fiche de la séance, `SegmentedControl.tsx`.
3. `AgendaRow` sert à l'Accueil : ajouts en option. Seul effet voulu sur l'Accueil : l'heure d'un match reporté y est barrée aussi.
4. Mêmes règles et mêmes tests dans les deux dépôts ; `docs/FONCTIONNALITES.md` mis à jour.

## Hors de ce plan

- **Le score d'un match passé** et le numéro de rencontre : l'API du planning ne les envoie pas. Ils sont dans Matchs.
- Un match sans date : l'API ne l'envoie pas au planning.
- Répondre directement dans le planning : les réponses restent dans « À faire ».

## Validation

- Un joueur, un coach, un coach aussi parent, une famille de deux enfants, un visiteur, un administrateur ; deux enfants dans la même équipe.
- Semaine vide avec et sans suite ; panne du planning ; panne de « À faire », qui ne doit jamais cacher le planning.
- 320, 390, 768 et 1 280 px ; lint, types et tests sans avertissement dans les deux dépôts.

## Stop conditions

- Une ligne du relevé ne peut pas être tenue : demander à Rida.
- L'onglet Planning d'une équipe perd une information.

## Maquettes

Envoyées à Rida le 25/12/2026, faites avec les vrais écrans et des données fictives : famille sur téléphone (site, app, semaine vide) et espace club sur ordinateur, avant et après. Écarts : la planche de l'espace club porte le menu public ; dans l'app, le titre d'aujourd'hui tiendra sur une ligne, sans « 2 rendez-vous ». « Tu coaches » n'y figure pas.
