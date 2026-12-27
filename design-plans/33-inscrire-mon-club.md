# 33. « Inscrire mon club » : recueillir les demandes des licenciés

Statut : **en attente** (27/12, autre sujet à régler avant). À valider avant de coder. Demande du 27/12 : une page qui incite les licenciés à faire venir leur club. Le service deviendra payant ; pour l'instant on rassemble les contacts. Au minimum : l'email de la personne et celui du club.

## La page publique `/inscrire-mon-club`

- S'adresse au licencié, tutoiement : « Fais entrer ton club sur Ball Manager », trois raisons concrètes, un vrai écran de convocation.
- Formulaire : **nom du club**, **email du club**, **ton email** (obligatoires), « tu es » (joueur, joueuse ou parent ; coach ; dirigeant ; facultatif).
- Sous le bouton, en clair : demande gratuite et sans engagement, service payant à terme pour les clubs, usage des emails, durée de garde.
- Après l'envoi : un message tout prêt à partager au président ou au coach (partage du téléphone, ou copier). C'est la personne qui l'envoie, depuis ses propres contacts.

On y arrive par l'accueil (plan 32), Google et le lien partagé.

## Espace plateforme, « Demandes de clubs »

- Une ligne par club (même email de club), le plus demandé d'abord, avec les personnes, la date et le suivi : Nouvelle, Contacté, Inscrit, Sans suite.
- Export CSV, suppression. Réservé à `platform_admin`.
- Un email à l'adresse d'aide à chaque nouvelle demande, sans doublon pour la même personne et le même club.

## Emails envoyés au club ou à la personne

**Aucun envoi automatique.** L'adresse du club est donnée par un tiers : un envoi automatique permettrait à n'importe qui de faire écrire Ball Manager à n'importe quelle adresse, et abîmerait la réputation du domaine qui porte aussi les codes de connexion. Le premier message au club part de la main du propriétaire.

## Données

- Une table `club_leads` : nom du club, email du club, email de la personne, rôle, suivi, dates. Ni adresse IP, ni autre donnée.
- Effacées après 12 mois, ou sur demande. La page Confidentialité le dit.
- Une seule finalité : cette demande. Pas de lettre d'information.
- Emails jamais écrits dans les journaux.

## Contre les robots

- Limite par adresse réseau et par jour, champ piège invisible, formats et longueurs contrôlés par l'API.
- La réponse est la même pour une demande déjà connue : on ne peut pas savoir qui a déjà écrit.
- Pas de captcha au départ.

## Changes

1. API : migration `club_leads` (RLS activée, aucun accès hors API), `POST /v1/public/club-leads`, `GET`, `PATCH` et `DELETE /v1/platform/club-leads`, email d'alerte, effacement quotidien à 12 mois, tests, docs.
2. Site : page, écran envoyé, page plateforme et entrée de menu, Confidentialité, plan du site, aperçu partagé, tests.
3. App : rien.

Ordre : migration appliquée par le propriétaire, API, site.

## Validation

- Tests : champs manquants, emails faux, doublon, robot, limite atteinte, API en panne (la saisie reste), accès refusé hors `platform_admin`, effacement.
- 320, 390, 768 et 1 280 px, clavier, lecteur d'écran. Aucun vrai email envoyé pendant les essais.

## Hors de ce plan

- Tarifs, paiement, création du club en libre-service.
- Un lien « Ton club n'est pas sur Ball Manager ? » sur les pages publiques des matchs, vues par les adversaires : à proposer ensuite.

## Stop conditions

- Une adresse deviendrait lisible hors de l'espace plateforme.
- Un email partirait vers un club sans action du propriétaire.
