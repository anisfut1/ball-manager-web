# 32. Une page d'accueil publique pour www.ball-manager.fr

Statut : **en attente** (27/12, autre sujet à régler avant). À valider avant de coder. Le plan 33 (« Inscrire mon club ») est dans `ball-manager-back`, `docs/plans/`.

## Constat

- `www.ball-manager.fr` renvoie toute personne non connectée vers l'écran de connexion (`src/proxy.ts`). Rien n'y dit ce qu'est Ball Manager.
- Google n'a donc à montrer que « Connexion à l'espace club ».
- Une famille qui tape l'adresse du site ne trouve pas son club : l'écran de connexion est réservé aux comptes de l'espace club.

## Ce qui change

Une personne **non connectée** voit, sur `/`, dans cet ordre :

1. **En-tête** : la marque et « Se connecter » (l'écran actuel, inchangé).
2. **Titre** : « Gérez votre club de basket, du calendrier FFBB à la table de marque », une phrase, deux boutons : « Trouver mon club » et « Inscrire mon club ».
3. **Le tableau d'affichage** d'un match, en grand.
4. **Familles, coachs, dirigeants** : un titre, une phrase et l'écran réel correspondant (convocation, match à préparer, tables du samedi).
5. **Trouver mon club** : les clubs actifs, avec leur logo, vers leur page publique.
6. **Inscrire son club** : un bouton vers la page du plan 33. Tant qu'elle n'est pas en ligne, ce bloc et son bouton n'apparaissent pas.
7. **Pied de page** : aide, confidentialité, suppression de compte, connexion, « service indépendant, sans lien avec la FFBB ».

Une personne **connectée** ne voit aucune différence : son club, le choix du club ou l'espace plateforme.

## Google et partage

- Titre : « Ball Manager : gérer son club de basket ». Description, adresse officielle, première ligne du plan du site.
- Aperçu partagé : la carte du plan 31, avec la marque Ball Manager.
- `/login` sort de Google (`noindex`) : la page d'accueil prend sa place.
- Données structurées `WebSite` et `Organization` : nom, adresse, logo. Rien d'autre.

## Règles

- Vrais composants (`Scoreboard`, `ConvocationCard`, `CoachMatchCard`, `SheetPreview`), données fictives, non cliquables, ignorés par les lecteurs d'écran (chaque texte dit l'essentiel).
- Aucun chiffre, avis, prix ni promesse inventés. Logos des stores : ceux du plan 35.
- Vouvoiement : la page s'adresse d'abord aux clubs.
- La liste des clubs vient de `GET /public/clubs`, déjà publique (choix du club dans l'app). API en panne : la page s'affiche sans la liste.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| `/` sans compte : écran de connexion | Page d'accueil, avec « Se connecter » en haut et en bas |
| `/` avec un compte : club, choix ou plateforme | Identique |
| Lien vers une page du club sans être connecté | Identique : connexion, puis retour à la page demandée |
| Raccourci installé sur le téléphone, connecté | Identique |
| Raccourci installé, déconnecté : écran de connexion | Page d'accueil, puis « Se connecter » : un geste de plus |
| `/login`, `/bienvenue`, `/mot-de-passe-oublie`, aide, confidentialité | Identiques |

## Changes

1. `src/proxy.ts` et `src/config/site.ts` : `/` ouvert **à l'identique seulement** (`PUBLIC_PATHS` compare un début d'adresse : y ajouter `/` ouvrirait tout le site).
2. `src/app/page.tsx` : page d'accueil sans session, comportement actuel avec.
3. `src/features/landing/` : la page et ses données d'exemple.
4. `src/app/sitemap.ts`, `/login`, image partagée, `docs/FONCTIONNALITES.md`.

Aucune modification de l'API, aucun script Supabase, rien dans l'app.

## Validation

- Tests : sans session, `/` s'affiche et toutes les autres pages privées redirigent encore ; avec session, comportement actuel ; API en panne.
- 320, 390, 768 et 1 280 px, clavier, lecteur d'écran, `next build`.
- Compatible avec la protection des scripts (CSP).

## Ordre

Rien ne bloque : la protection (29/12) et le lot Google (30/12) sont en ligne.

## Stop conditions

- Une page privée deviendrait lisible sans compte.
- Une personne connectée verrait la page d'accueil à la place de son club.
