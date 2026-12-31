# 36. Fin de la connexion unique

Suite du plan 34 (lot 2). Statut : **validé et codé le 31/12/2026.** Reste la dernière étape du volet technique. Dépôts : `ball-manager-back`, `ball-manager-web`, `ball-manager-app`. Volet technique : `ball-manager-back`, `docs/plans/36-session-unique.md`.

## Ce qui change

**1. `/login` sert à tout le monde.** Un compte sans espace club, mais qui suit une fiche, arrive sur son accueil de licencié.

| Compte | Après connexion |
|---|---|
| Espace club, avec ou sans fiche | Comme aujourd'hui |
| Une ou plusieurs fiches dans un club | L'accueil de ce club |
| Fiches dans plusieurs clubs | Choix du club |
| Fiche en attente de validation | L'accueil, qui dit déjà « en attente » |
| Rien du tout | « Aucun club pour l'instant », avec le chemin pour retrouver sa fiche |
| Lien vers une page de l'espace club, sans y avoir droit | « Introuvable », comme aujourd'hui ; son bouton ramène à son espace |

Textes de la page : « Connexion », « Le même compte pour l'espace club et l'espace licencié ».

**2. « Mon espace licencié »** dans le menu du compte de l'espace club, seulement si le compte suit une fiche validée. Il ouvre le club affiché ; sinon le premier où il suit une fiche.

**3. « Se déconnecter partout »** : menu du compte (espace club), « Mon compte » (licencié), Profil (app). Une confirmation, puis tous les navigateurs et téléphones sont déconnectés, celui-ci compris, et leurs notifications s'arrêtent. « Se déconnecter » ne change pas : cet appareil seulement.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| « Se déconnecter », « Me déconnecter de cet appareil » | Identiques |
| « Page publique » en haut de l'espace club | Identique |
| « Pour les comptes créés par le club » | Remplacé : ce n'est plus vrai |
| Connexion depuis la page publique d'un club | Identique |

## Changes

1. API : clubs suivis dans `GET /v1/me` (champ ajouté) ; déconnexion de tous les appareils ; tests, docs.
2. Site : `src/app/page.tsx`, `login`, `UserMenu`, `MobileChrome`, `AccountApp`, tests.
3. App : bouton dans Profil, tests. Mise à jour à distance possible.

Aucun script Supabase.

## Validation

- Chaque ligne du premier tableau, API en panne comprise (« Réessayer », jamais « Aucun club »).
- Deux navigateurs et l'app : « Se déconnecter partout » les ferme tous, notifications comprises ; un autre compte n'est pas touché.
- 320, 390, 768 et 1 280 px, clavier, lecteur d'écran, Safari.

## Limites

- Un ancien lien personnel n'est pas un compte : il marche jusqu'au 31 janvier 2027 sur l'appareil où il est ouvert.
- Une page déjà affichée reste à l'écran jusqu'au prochain geste.

## Stop conditions

- Une personne serait déconnectée par la mise en ligne.
- Un menu montrerait un espace auquel la personne n'a pas droit.
