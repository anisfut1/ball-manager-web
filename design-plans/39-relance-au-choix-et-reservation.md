# Plan 39 : relancer quelques personnes, réservation de salle pour les coordinateurs

Statut : **validé le 01/01/2027**, maquettes comprises ; codé, à relire. Demandes du club, même jour. À faire sur la branche de refonte, **avant** l'essai sur de vrais téléphones.

Maquettes (données fictives) : [application](39-maquettes/app.jpg), [site](39-maquettes/site.jpg).

## 1. Relancer quelques personnes

« Relancer », en haut des résultats, envoie à **tous** ceux qui n'ont pas répondu : il ne change pas. On ajoute le choix de quelques-uns, déjà présent dans l'espace du club sur le site.

| Où | Changement |
|---|---|
| Application, sondages du club et d'équipe | « Qui a répondu quoi », « Sans réponse » : une case par personne, « Tout choisir », puis « Relancer 3 personnes » en bas. Le panneau de relance habituel dit qui la reçoit |
| Site, sondages des coachs | Les mêmes cases, comme dans l'espace du club |

- Cases visibles seulement si on peut relancer : sondage ouvert, et droit de le gérer.
- Limite de l'API inchangée : trois relances par sondage, 12 heures entre deux. **Relancer deux personnes compte comme une relance du sondage**, et c'est écrit dans le panneau.
- « Tout choisir » ne coche que les personnes affichées ; « Voir plus » en ajoute.
- API : rien à changer, elle accepte déjà une liste de personnes.

## 2. Réservation de salle

| Qui | Aujourd'hui | Proposé |
|---|---|---|
| Coordinateur, application | Voit le bouton, puis bloqué par une connexion administrateur | Ouvre le planning et partage le PDF |
| Coordinateur, site (espace des licenciés) | Rien | Bouton sur la page Matchs, même planning, même PDF |
| Compte « Coordinateur » de l'espace du club, site | Refusé | Ouvre la page |
| Administrateur du club | A accès | Garde son accès |
| Fiche « Admin » sans compte administrateur, application | Voit le bouton, puis bloquée | Comme le coordinateur |
| Coach, joueur, famille | Ne voit rien | Ne voit rien |

- **PDF dans l'application** : créé sur le téléphone et partagé aussitôt (email, WhatsApp, impression), pour tous. Il ne demande plus de se connecter au site. Même contenu, une page A4 paysage.
- Le planning réunit des matchs déjà publics : la règle porte sur qui voit l'outil, aucune donnée privée n'est ouverte. Les noms d'adversaires et d'horaires sont ceux de l'onglet Matchs.
- API : rien à changer.

## Ce que cela demande

- Deux modules d'Expo dans l'application (`expo-print`, `expo-sharing`), donc un nouveau build. La 1.1.0 n'est pas encore construite : c'est le bon moment. Plus tard, il faudrait repasser par les stores.
- Un seul calcul du planning par dépôt, réutilisé ; des tests sur qui voit le bouton, le contenu du PDF et la relance au choix.

**Rien n'est retiré.** Dans l'application, « Exporter en PDF », qui ouvrait le site, devient « Partager le PDF ».
