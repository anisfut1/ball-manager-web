# Plan 21 : Accueil, voir tout de suite ce qu'il y a à faire

Dépôts : `ball-manager-web` (9356d55), `ball-manager-app` (6e8fc6c). Aucun changement d'API. Statut : **version 4 validée par le club le 25/12/2026, avec ses maquettes, en ligne.**

Écran concerné : l'accueil personnel des coachs, joueurs et familles (`/public/{club}/accueil` et premier onglet de l'app). L'accueil de l'espace club (administrateurs) ne change pas.

## Constat

Mesuré sur les vrais écrans, données fictives, téléphone de 390 px de large.

1. **Très long.** L'accueil d'un coach de deux équipes fait environ 5 400 px, soit six écrans ; celui d'un parent de deux enfants, environ 5 000 px.
2. **Un match du coach occupe jusqu'à trois cartes** sur le site (convocation, table de marque, maillots), séparées les unes des autres. L'app les regroupe déjà.
3. **Ce qui est fait prend autant de place que ce qui reste à faire.**
4. **Le prochain match est après tout le reste** sur le site ; dans l'app il est en haut.
5. **Une panne ne se voit pas.** Si « À faire » ne se charge pas, la partie disparaît sans un mot, sur le site comme dans l'app : une famille peut croire qu'elle n'a rien à confirmer.
6. **Plusieurs personnes : deux accueils mélangés.** Prochain match, résultats et tables ne concernent que la première personne ; « À faire » et l'agenda mélangent tout le monde. Le site n'offre aucun moyen de changer de personne (`switchTo` existe dans `PublicIdentityProvider` mais aucun écran ne l'appelle) ; l'app ne le permet que dans Profil.
7. **Le site et l'app ne comptent pas pareil** : une convocation envoyée avec deux réponses en attente est « Fait » sur le site et « à faire » dans l'app. Un refus reçu est « à faire » sur le site, pas dans l'app.

8. **Créer un sondage est loin.** App : équipe, Sondages, Nouveau. Site : un coach ne peut pas en créer avec son accès de coach, alors que l'API le permet (`/v1/public/clubs/{club}/team-polls`).

Les points 5 à 8 sont lus dans le code, pas constatés en production.

## Design decision

### Retours du club sur la version 1

- Un coach a forcément un compte : le message « Crée ton compte » disparaît pour lui, et les **résultats de ses équipes** prennent sa place.
- **Un onglet par personne** au lieu de deux accueils mélangés.
- **« Créer un sondage » remonte** en haut de l'accueil du coach.
- **Le bilan de la saison**, repris de la page Résultats, au-dessus des derniers matchs : celui des **équipes de la personne, une ligne par équipe**, jamais celui de tout le club.
- Un coach sans enfant rattaché n'a **pas d'onglet** ; c'est le cas courant.

### Onglets par personne (site et app)

- Un onglet par personne : prénom, puis « Coach » ou l'équipe, et le **nombre de choses à faire**, visible sans ouvrir l'onglet. Un coach qui a un enfant a donc le sien et celui de l'enfant.
- Tout l'accueil suit l'onglet : prochain match, résultats, à faire, tables, agenda. Un sondage qui concerne deux enfants apparaît dans les deux onglets, et chacun compte sa propre réponse.
- Une seule personne : pas d'onglets, rien ne change. « Ajouter un enfant » est au bout des onglets, sinon à sa place actuelle.
- Changer d'onglet change la personne active partout (Tables, Dérogations, Équipe), comme Profil dans l'app. Le dernier onglet choisi est retenu.
- Un lien de notification ouvre toujours la fiche demandée, quel que soit l'onglet.
- Le mélange de tous les enfants reste disponible dans « Mon planning ».

### Lot 1, site

- **Prochain match** : un seul bloc, compact, juste sous les boutons. Il garde les deux logos, l'heure, la date, le côté, le gymnase, la journée, la compétition et le compte à rebours.
- **À faire · N** : le nombre de choses en attente. D'abord les convocations, puis les disponibilités, puis le reste dans l'ordre actuel (même début d'ordre que l'app).
- **Coach : une carte par match**, avec le gymnase une seule fois en titre, puis une ligne par sujet (convocation, table de marque, maillots), chacune avec son lien.
- **Déjà fait** : une ligne par élément, avec la réponse donnée et, pour une convocation, l'heure et le lieu de rendez-vous et le message du coach. « Modifier » rouvre la carte complète. Un élément auquel on vient de répondre reste à sa place jusqu'au prochain passage, comme aujourd'hui.
- **Mon agenda** : une ligne par rendez-vous au lieu d'une grande carte. Un entraînement s'ouvre d'un clic pour tout le monde, si la page de destination l'accepte ; sinon il reste sans lien, comme aujourd'hui.
- **Ordinateur** : « À faire » et l'agenda à gauche ; tables et raccourcis à droite, visibles dès l'ouverture.
- **Panne** : « Impossible de charger ce que tu as à faire » et « Réessayer », à la place du vide. Même bouton si tout l'accueil échoue. Une panne de la checklist est signalée aussi.

- **Bilan de la saison** : une ligne par équipe de l'onglet ouvert, avec victoires, défaites, pourcentage, derniers résultats et plus large victoire. Sur ordinateur, tout tient sur une ligne ; sur téléphone, trois lignes fines par équipe, les derniers résultats à faire glisser au-delà de la largeur. Chaque case et la plus large victoire ouvrent le match.
- Les calculs sortent de `SeasonBoard` pour être partagés : une équipe a les mêmes chiffres ici et dans Résultats, qui ne change pas. Les matchs viennent de la liste publique, filtrée par équipe depuis le début de la saison. Bloc secondaire : il se charge à part, ne retarde pas « À faire », et une équipe sans match joué n'a pas de ligne.
- **Derniers matchs** (« de tes équipes » ou le nom de l'équipe) sous le bilan, les six actuels, en cartes à faire glisser sur téléphone et tous visibles sur ordinateur.
- **« Crée ton compte »** : retiré pour un coach. Pour un joueur ou un parent venu par un lien personnel, il reste, après « À faire ». Si un coach arrive quand même par un lien, il garde « Créer mon compte » dans ses raccourcis : rien n'est bloqué.

### Lot 2, app

- Même bloc « Prochain match », mêmes lignes « Déjà fait » et agenda, même message en cas de panne.
- **Les cartes du coach gardent leurs boutons**, dont « Demander les disponibilités » en un seul geste. Elles gagnent l'heure, le côté et le gymnase.
- Les raccourcis passent après les tables, pour que « À faire » remonte. L'heure de fin des entraînements et « Planning complet » apparaissent, comme sur le site.

- Mêmes onglets, même bilan par équipe (`SeasonBoard` existe aussi dans l'app), mêmes derniers matchs, et « Créer un sondage » qui ouvre le formulaire existant, l'équipe déjà choisie et modifiable.

### Lot 3, sondages d'équipe sur le site

- « Créer un sondage » ouvre un formulaire pour les équipes du coach, avec les mêmes règles que l'app.
- Il faut aussi pouvoir suivre ce qu'on a créé : liste, résultats, relancer, clore, rouvrir et supprimer, comme dans l'app. L'API existe déjà.
- Ce lot aura ses propres maquettes avant d'être codé. Jusque-là, le bouton n'est pas affiché sur le site.

### Une seule règle pour « fait »

Un match du coach est à faire tant qu'il reste une réponse en attente, un refus, un match modifié depuis l'envoi, un poste de table libre ou les maillots à attribuer. Même règle et même test sur le site et dans l'app. Conséquence : le site affichera plus souvent « à faire » qu'aujourd'hui, l'app aussi en cas de refus ou de table incomplète.

### Rien ne disparaît : relevé de la page actuelle, élément par élément

| Aujourd'hui | Ensuite |
|---|---|
| Nom, équipes et rôles, « Ta semaine au club » | Identiques |
| Boutons « Fiche équipe » ou « Mon équipe », « Mon planning » | Identiques |
| Prochain match : logos, équipes, date, heure, côté, gymnase, journée, compétition, compte à rebours, lien | Tout est gardé, en plus compact |
| « Crée ton compte » (site) | Retiré pour un coach, à la demande du club ; gardé pour les autres, après « À faire » |
| Invitation aux notifications (app) | Identique |
| Checklist du coach : semaine, nombre à faire, cases, notes, « En retard », « Tout est fait » | Identique |
| « Ajouter un enfant » | Gardé, au bout des onglets |
| « Pour Lina, Adam » | Remplacé par les onglets, qui portent les prénoms |
| Entraînement : trois réponses, horaires, lieu, « Horaire modifié » | Identique ; « Horaire modifié » ajouté dans l'app |
| Disponibilité : trois réponses, match, date, côté, gymnase, « Le coach attend ta réponse » | Identique |
| Convocation : rendez-vous, lieu et adresse, message, deux réponses, « Voir le message complet », match annulé | Identique ; message complet et adresse ajoutés dans l'app |
| Sondage : question, pour qui, date de fin, « Clos », relance, bouton | Identique |
| Maillots de la famille et « J'ai vu » | Identiques |
| Coach, convocation : étape, comptes de réponses, match modifié | Gardés, une ligne de la carte du match |
| Coach, table de marque : postes définis, lien | Gardés, une ligne de la même carte |
| Coach, maillots : attribués ou non, « Choisir » | Gardés, une ligne de la même carte |
| Coach, réponses au prochain entraînement | Identiques |
| « Fait », toujours modifiable | « Déjà fait », une ligne, « Modifier » |
| « Tout est à jour » ; app : « Rien à faire pour l'instant » | Gardés |
| Aucune équipe associée : explication | Identique |
| Agenda : jour, nombre, heure de début et de fin, lieu, côté, journée, compétition, logo adverse, annulé ou reporté, « Tu coaches » | Tout est gardé, sur une ligne ; le prénom est dans l'onglet |
| « Planning complet » | Identique ; ajouté dans l'app |
| Tables : tenues cette saison, prévues, « Se positionner », détail de chaque table | Identiques |
| Derniers résultats : V ou D, équipe, adversaire, score, lien | Gardés, tous les six, remontés sous le bilan de la saison |
| Raccourcis : autres équipes, Entraînements, dérogations, Tâches coachs, compte | Tous gardés, après les tables |
| Lien expiré : « Demander un nouveau lien » ; app : personne plus accessible | Identiques |

## Changes

Le site et l'app filtrent les réponses déjà reçues ; aucun changement d'API.

1. Un test par ligne du relevé, passé **d'abord sur l'écran actuel** (premier commit), puis conservé pendant la refonte.
2. Site : `PublicHomeApp.tsx`, `ActionCenter.tsx`, `MatchActionCards.tsx`. `ActionCenter` sert aussi à la fiche d'un match (`matchId`) : elle ne doit pas changer. `MatchTicket` sert à l'espace club : le bloc compact est une variante, pas un remplacement.
3. App : `(tabs)/index.tsx`, `ActionCards.tsx`, `action-center-model.ts`.
4. `docs/FONCTIONNALITES.md` mis à jour.

## Validation

- Coach, coach qui a un enfant, coach qui joue aussi, joueur, parent de deux enfants, changement d'onglet pendant un chargement, personne sans équipe, club sans donnée ; pannes de chaque appel ; réponse refusée par le serveur.
- 390, 768 et 1 280 px ; captures avant/après, aucune barre de défilement horizontale.
- `npm run lint`, `npm run typecheck`, `npm test` sans erreur ni avertissement dans les deux dépôts.

## Stop conditions

- Une ligne du relevé ne peut pas être tenue : demander au club avant de continuer.
- Un changement d'API devient nécessaire.

## Maquettes

Version 4 envoyée au club le 25/12/2026, faite avec les vrais composants et des noms fictifs : coach sans enfant rattaché (téléphone et ordinateur), parent de deux enfants, coach qui a aussi un enfant, et l'app. Elles ne montrent pas les messages de panne ni le lot 3.
