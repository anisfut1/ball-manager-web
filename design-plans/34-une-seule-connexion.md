# 34. Une seule connexion sur tout le site

Statut : **lot 1 validé le 28/12/2026 et codé**, avec la seconde connexion supprimée (retour du club, 28/12). Reste du lot 2 à faire. Retour du club (28/12) : « si je suis connecté, je dois le savoir ».

## Constat

Un compte (email et mot de passe) est le même partout, mais le site garde deux connexions séparées : espace club (`/c`, `/platform`) et espace licencié (`/public`).

| Situation | Aujourd'hui |
|---|---|
| Connecté à l'espace club, puis page publique | La page reconnaît un membre (noms complets), l'en-tête ne montre rien |
| Même situation, onglet Accueil | Demande de se connecter à nouveau |
| Connecté comme licencié, puis espace club | Demande de se connecter à nouveau |
| Se déconnecter d'un côté | L'autre côté reste connecté |
| Visiteur non connecté | Aucun bouton « Se connecter » dans l'en-tête |
| Compte de licencié sur `/login` | « Aucun club pour l'instant », sans chemin vers son espace |

## Règle

**Un compte, une connexion, un état affiché partout.** Ce que la page montre et ce que l'en-tête dit viennent de la même information.

## Lot 1 : on sait toujours si on est connecté

- En-tête public, connecté : le nom et un menu (email, rôle, « Espace club » si on y a droit, « Mon compte », « Se déconnecter »). Lu par le serveur, donc affiché d'emblée, sans clignotement.
- En-tête public, non connecté : « Se connecter ».
- « Se déconnecter », où qu'il soit : déconnecté de **tout** le site sur ce navigateur (espace club, espace licencié, ancien lien personnel).
- Pages aux noms abrégés : « Noms abrégés et sans photo pour les visiteurs ».
- Une seule connexion, dans les deux sens : la session de l'espace club sert à l'espace licencié ; « Espace club » déplace la session du compte (jamais deux copies d'une même session).
- Ancien lien personnel encore présent sur l'appareil : « L'ajouter à mon compte », jamais d'office (ordinateur partagé du club).
- Accueil public d'un compte sans fiche rattachée : « Il ne manque que ta fiche », sans redemander de se connecter. API en panne : « Réessayer », pas « Se connecter ».

## Lot 2 : se connecter une seule fois

- Espace club, menu du compte : « Mon espace licencié » si le compte suit une fiche (sans intérêt avant : il faudrait se reconnecter).
- Déconnecter tous les appareils (téléphone perdu).
- `/login` avec un compte de licencié : arrivée dans son espace licencié. Avec les deux : espace club, comme aujourd'hui.
- Les personnes déjà connectées le restent : leur session est reprise à la visite suivante.
- Session de l'espace club en cookie `HttpOnly`, comme celle des licenciés. D'ici là, elle reste lisible par le code de la page, comme aujourd'hui ; celle d'un simple licencié ne l'est jamais.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| « Se déconnecter » (club) et « Se déconnecter » (licencié) | Un seul effet, partout |
| « Oublier ce navigateur » (ancien lien personnel) | Identique jusqu'au 31 janvier 2027 |
| Changer d'enfant suivi, « Mon compte », « Créer mon compte » | Identiques |
| « Page publique » dans l'espace club | Identique |
| Ce que voient visiteurs et membres | Identique : aucun droit ne change |

## Changes

1. Site, lot 1 : `PublicShell`, `PublicAccountChip`, `UserMenu`, `MobileChrome`, déconnexion commune, lecture de l'état dans `src/lib/api/publicViewer.ts`, tests.
2. API, lot 1 : `GET /v1/public/clubs/{slug}/viewer` (nom, email, membre ou non, demande en attente, accès à l'espace club), même décision que `isClubViewer`. Ainsi l'en-tête ne peut pas contredire la page.
3. Site, lot 2 : une session commune, reprise de l'ancienne, `/login`, accueil public.
4. App : rien, elle n'a qu'une connexion. Aucun script Supabase.

## Validation

- Visiteur, licencié, parent de deux enfants, coach, administrateur sans fiche, administrateur avec fiche, plateforme, ancien lien personnel, compte en attente de validation, session expirée.
- Deux onglets : se déconnecter dans l'un se voit aussitôt dans l'autre ; s'y connecter, à la page suivante. Une saisie en cours dans un onglet de visiteur n'est pas perdue.
- Safari, raccourci installé, téléphone, clavier, lecteur d'écran.
- Compatible avec la protection des scripts.

## Stop conditions

- Une personne serait déconnectée par la mise en ligne.
- Une donnée deviendrait visible à quelqu'un qui ne la voit pas aujourd'hui.
- Un jeton de session deviendrait lisible par le code de la page.
