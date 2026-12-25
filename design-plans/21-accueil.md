# Plan 21 : Accueil, voir tout de suite ce qu'il y a à faire

Dépôts : `ball-manager-web` (9356d55), `ball-manager-app` (6e8fc6c). Aucun changement d'API. Statut : **à valider, avec ses maquettes.**

Écran concerné : l'accueil personnel des coachs, joueurs et familles (`/public/{club}/accueil` et premier onglet de l'app). L'accueil de l'espace club (administrateurs) ne change pas.

## Constat

Mesuré sur les vrais écrans, données fictives, téléphone de 390 px de large.

1. **Très long.** L'accueil d'un coach de deux équipes fait environ 5 400 px, soit six écrans ; celui d'un parent de deux enfants, environ 5 000 px.
2. **Un match du coach occupe jusqu'à trois cartes** sur le site (convocation, table de marque, maillots), séparées les unes des autres. L'app les regroupe déjà.
3. **Ce qui est fait prend autant de place que ce qui reste à faire.**
4. **Le prochain match est après tout le reste** sur le site ; dans l'app il est en haut.
5. **Une panne ne se voit pas.** Si « À faire » ne se charge pas, la partie disparaît sans un mot, sur le site comme dans l'app : une famille peut croire qu'elle n'a rien à confirmer.
6. **Parent de plusieurs enfants : l'accueil n'en regarde qu'un** pour le prochain match, les derniers résultats et les tables de marque. Seul l'agenda mélange les enfants, et il écrit « Ton équipe » pour l'équipe d'un enfant.
7. **Le site et l'app ne comptent pas pareil** : une convocation envoyée avec deux réponses en attente est « Fait » sur le site et « à faire » dans l'app. Un refus reçu est « à faire » sur le site, pas dans l'app.

Les points 5 à 7 sont lus dans le code, pas constatés en production.

## Design decision

### Lot 1, site

- **Prochain match** : un seul bloc, compact, juste sous les boutons. Il garde les deux logos, l'heure, la date, le côté, le gymnase, la journée, la compétition et le compte à rebours.
- **À faire · N** : le nombre de choses en attente. D'abord les convocations, puis les disponibilités, puis le reste dans l'ordre actuel (même début d'ordre que l'app).
- **Coach : une carte par match**, avec le gymnase une seule fois en titre, puis une ligne par sujet (convocation, table de marque, maillots), chacune avec son lien.
- **Déjà fait** : une ligne par élément, avec la réponse donnée et, pour une convocation, l'heure et le lieu de rendez-vous et le message du coach. « Modifier » rouvre la carte complète. Un élément auquel on vient de répondre reste à sa place jusqu'au prochain passage, comme aujourd'hui.
- **Mon agenda** : une ligne par rendez-vous au lieu d'une grande carte. Un entraînement s'ouvre d'un clic pour tout le monde, si la page de destination l'accepte ; sinon il reste sans lien, comme aujourd'hui.
- **Ordinateur** : « À faire » et l'agenda à gauche ; tables, résultats et raccourcis à droite, visibles dès l'ouverture.
- **Panne** : « Impossible de charger ce que tu as à faire » et « Réessayer », à la place du vide. Même bouton si tout l'accueil échoue. Une panne de la checklist est signalée aussi.

### Lot 2, app

- Même bloc « Prochain match », mêmes lignes « Déjà fait » et agenda, même message en cas de panne.
- **Les cartes du coach gardent leurs boutons**, dont « Demander les disponibilités » en un seul geste. Elles gagnent l'heure, le côté et le gymnase.
- Les raccourcis passent après les résultats, pour que « À faire » remonte. L'heure de fin des entraînements et « Planning complet » apparaissent, comme sur le site.

### Lot 3, plusieurs enfants (site et app)

- Prochain match, résultats et tables prennent en compte toutes les personnes de l'appareil, avec le prénom. Un appel `/home` par personne, avec son propre lien ; une personne en échec n'empêche pas les autres. Avec une seule personne, rien ne change.
- « Son équipe » avec le prénom, quand il s'agit d'un enfant.

### Une seule règle pour « fait »

Un match du coach est à faire tant qu'il reste une réponse en attente, un refus, un match modifié depuis l'envoi, un poste de table libre ou les maillots à attribuer. Même règle et même test sur le site et dans l'app. Conséquence : le site affichera plus souvent « à faire » qu'aujourd'hui, l'app aussi en cas de refus ou de table incomplète.

### Rien ne disparaît : relevé de la page actuelle, élément par élément

| Aujourd'hui | Ensuite |
|---|---|
| Nom, équipes et rôles, « Ta semaine au club » | Identiques |
| Boutons « Fiche équipe » ou « Mon équipe », « Mon planning » | Identiques |
| Prochain match : logos, équipes, date, heure, côté, gymnase, journée, compétition, compte à rebours, lien | Tout est gardé, en plus compact |
| « Crée ton compte » (site) et invitation aux notifications (app) | Identiques, même place |
| Checklist du coach : semaine, nombre à faire, cases, notes, « En retard », « Tout est fait » | Identique |
| « Ajouter un enfant », « Pour Lina, Adam » | Identiques |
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
| Agenda : jour, nombre, heure de début et de fin, lieu, côté, journée, compétition, logo adverse, annulé ou reporté, « Tu coaches », prénom | Tout est gardé, sur une ligne |
| « Planning complet » | Identique ; ajouté dans l'app |
| Tables : tenues cette saison, prévues, « Se positionner », détail de chaque table | Identiques |
| Derniers résultats : V ou D, équipe, adversaire, score, lien | Identiques |
| Raccourcis : autres équipes, Entraînements, dérogations, Tâches coachs, compte | Tous gardés, après les résultats |
| Lien expiré : « Demander un nouveau lien » ; app : personne plus accessible | Identiques |

## Changes

1. Un test par ligne du relevé, passé **d'abord sur l'écran actuel** (premier commit), puis conservé pendant la refonte.
2. Site : `PublicHomeApp.tsx`, `ActionCenter.tsx`, `MatchActionCards.tsx`. `ActionCenter` sert aussi à la fiche d'un match (`matchId`) : elle ne doit pas changer. `MatchTicket` sert à l'espace club : le bloc compact est une variante, pas un remplacement.
3. App : `(tabs)/index.tsx`, `ActionCards.tsx`, `action-center-model.ts`.
4. `docs/FONCTIONNALITES.md` mis à jour.

## Validation

- Coach, joueur, parent de deux enfants, personne sans équipe, club sans donnée ; pannes de chaque appel ; réponse refusée par le serveur.
- 390, 768 et 1 280 px ; captures avant/après, aucune barre de défilement horizontale.
- `npm run lint`, `npm run typecheck`, `npm test` sans erreur ni avertissement dans les deux dépôts.

## Stop conditions

- Une ligne du relevé ne peut pas être tenue : demander à Rida avant de continuer.
- Un changement d'API devient nécessaire.

## Maquettes

Envoyées à Rida le 25/12/2026, faites avec les vrais composants et des noms fictifs : coach et parent sur téléphone, coach sur ordinateur, coach et parent dans l'app. Elles ne montrent pas les messages de panne ni le lot 3.
