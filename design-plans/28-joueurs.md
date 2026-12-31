# Plan 28 : page Joueurs, tout le club d'un coup d'œil

Dépôts : `ball-manager-back` (3339f98), `ball-manager-web` (a482670). Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

Page `/c/{club}/joueurs` et fiche d'un joueur. L'app n'a pas cette liste : elle ne change pas.

## Lot 1, en premier : un coach a toujours ses équipes

**Aujourd'hui** : le mégaphone donne le rôle Coach en un clic, sans demander les équipes. Depuis le 25/12/2026 (plan 27), un coach sans équipe cochée ne peut plus demander de dérogation. La fiche dit encore « pour les matchs à venir du club ».

**Ensuite** :

- Les trois icônes deviennent un bouton **« Rôles »** qui ouvre un panneau : Coach avec ses équipes, Coordinateur, Admin, chacun expliqué en une phrase. Rien n'est enregistré avant « Enregistrer ».
- Coach coché sans équipe : « Enregistrer » reste gris et le panneau dit pourquoi.
- Donner le rôle Admin demande une confirmation.
- Le même panneau sert dans la fiche, dans sa propre carte « Rôles », et ses textes dans « Ajouter une personne ».
- Un coach déjà nommé sans équipe porte « Coach sans équipe » en orange.

## Lot 2 : la liste

### Équipes réduites

- **Toutes les équipes sont réduites à l'arrivée.** Chaque ligne donne le nom, le nombre de personnes, les coachs et combien ne sont pas connectés.
- Toucher une équipe l'ouvre. « Tout ouvrir » et « Tout réduire » au-dessus.
- Les équipes ouvertes et la position restent quand on revient d'une fiche.
- Une recherche ou un filtre ouvre seulement les équipes concernées : « 1 sur 12 ». L'effacer remet les équipes comme avant.
- Glisser une carte sur une équipe réduite fonctionne.

### Filtres

Tous, Pas connectés, Sans email, Sans équipe, Coachs, Plus dans FBI, chacun avec son nombre. Un filtre à zéro n'apparaît pas. Pour un admin ; un autre membre garde la recherche et les équipes réduites.

### « Pas connecté », comme dans Équipe

Remplace la pastille verte ou orange. Même règle que la page Équipe et les sondages : un accès a été ouvert, par un compte ou par un lien personnel. Le détail des comptes reste dans « Comptes rattachés ».

### Une seule carte pour la gestion

Trois lignes repliées au-dessus de la liste : **Demandes à traiter** (rattachements et demandes de lien, avec leur nombre), **Licenciés FBI** (date, bouton « Mettre à jour » toujours visible), **Comptes rattachés**. Ouvrir une ligne montre le bloc actuel, complet.

### Qui n'est plus dans FBI

Le filtre « Plus dans FBI » montre les personnes, avec la corbeille sur leur ligne. La suppression existe aussi dans la fiche.

## Petites corrections

- U9 avant U11 ; « U13 (F) » et « U13 (M) » au lieu de deux « U13 ».
- Vouvoiement sur toute la page.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| Ajouter une personne | Identique |
| Nombre de licenciés et d'équipes | Sous le titre |
| Demandes de rattachement : valider, refuser, confirmer, retirer | Dans « Demandes à traiter » |
| Demandes de lien : approuver, refuser | Dans « Demandes à traiter » |
| Comptes rattachés : recherche, retirer, supprimer le compte | Dans la ligne du même nom |
| FBI : date, mise à jour, essais, messages, dépôt du fichier Excel, aide, lien vers les identifiants | Dans « Licenciés FBI » ; un échec ou un essai en cours ouvre la ligne |
| « 3 joueurs ne sont plus dans les licences validées » | Filtre, avec les noms |
| Recherche par nom ou n° de licence, message des numéros masqués | Identiques |
| Répartir automatiquement par catégorie | Dans « Sans équipe » |
| Glisser une carte, choisir l'équipe sur la ligne | Identiques |
| Photo, nom, inactif, n° de licence, catégorie, sexe | Identiques |
| Rôles et équipes coachées visibles sur la ligne | En badges |
| Icônes Admin, Coach, Coordinateur | **Remplacées** par « Rôles » |
| Corbeille avec confirmation | Identique, et aussi dans la fiche |
| Pastille « A un compte » | **Remplacée** par « Pas connecté » |
| Équipes toutes ouvertes | **Réduites**, « Tout ouvrir » les remet |

Un test par ligne, passé d'abord sur l'écran actuel (premier commit).

## API (lot 2)

- Liste des licenciés : `reachable`, renseigné pour un admin, `null` sinon.
- État de l'import : `notInExportIds`. **Une migration** : `licence_import_runs.not_in_export_ids uuid[] not null default '{}'`, des identifiants, jamais de noms. À appliquer avant l'API. Les noms apparaissent à la première mise à jour FBI qui suit ; d'ici là, le nombre actuel reste affiché.
- Une personne supprimée, désactivée ou revenue dans FBI sort du filtre.

## Changes

1. Site, lot 1 : panneau `RolesSheet`, `RosterBoard`, `LicenciePublicAccessCard`, `AddPersonButton`. Mis en ligne seul, sans attendre l'API.
2. API : contrat, `licencies/routes.ts`, `sync-from-fbi.ts`, migration, tests, `docs/LICENCIES.md`.
3. Site, lot 2 : liste, filtres, carte de gestion, `docs/FONCTIONNALITES.md`.

## Hors de ce plan

- Envoyer un accès à plusieurs personnes d'un coup : aujourd'hui, une fiche à la fois.
- Les chiffres et matchs de la fiche.

## Validation

- Admin, coordinateur, coach, joueur ; club sans import FBI ; 200 personnes.
- 320, 390, 768 et 1 280 px ; clavier et lecteur d'écran ; glisser vers une équipe réduite.
- Aucun appel au vrai FBI pendant les tests.

## Stop conditions

- Un membre non admin pourrait savoir qui est connecté ou qui n'a pas d'email.
- Une action de la page actuelle n'aurait plus de place.

## Maquettes

Envoyées au club le 25/12/2026, composants du site et données fictives. Sur 118 personnes et un écran de téléphone, la page passe d'environ 16 000 à moins de 2 000 pixels de haut.
