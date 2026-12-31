# 32. Une page d'accueil publique pour www.ball-manager.fr

Statut : **à valider, avec ses maquettes** (version 2 du 31/12/2026 ; la première date du 27/12). Rien n'est codé. Le plan 33 (« Inscrire mon club ») est dans `ball-manager-back`, `docs/plans/`.

## Constat

- `www.ball-manager.fr` renvoie toute personne non connectée vers l'écran de connexion (`src/proxy.ts`). Rien n'y dit ce qu'est Ball Manager.
- Google n'a donc à montrer que « Connexion ».
- Une famille sans compte lit « créez-le depuis la page de votre club », sans lien pour la trouver.

## Ce qui change

Une personne **non connectée** voit, sur `/`, dans cet ordre :

1. **En-tête** : la marque et « Se connecter ».
2. **Titre** : « Votre club de basket, du calendrier FFBB à la table de marque », et une phrase.
3. **Trouver mon club**, juste à côté sur ordinateur, juste en dessous sur téléphone : les clubs actifs, avec leur logo, vers leur page publique.
4. **Logos des stores** (composant du plan 35).
5. **Le tableau d'affichage** d'un match, en grand.
6. **Familles, coachs, dirigeants** : un titre, une phrase et l'écran réel correspondant (convocation, match à préparer, tables du samedi).
7. **Pied de page** : aide, confidentialité, suppression de compte, connexion, « service indépendant, sans lien avec la FFBB ».

Une personne **connectée** ne voit aucune différence : son club, son espace licencié, le choix ou l'espace plateforme.

`/login` : « la page de votre club » devient un lien vers la liste. « Aucun club pour l'instant » (compte sans club ni fiche) montre la même liste.

### Trouver mon club, selon le nombre de clubs

| Clubs | Affichage |
|---|---|
| 1 à 6 | Tous, une grande carte chacun |
| 7 et plus | Champ « Nom de votre club », les 6 premiers par ordre alphabétique sur des lignes plus fines, « Voir les 50 clubs » |

- La recherche porte sur le nom, sans tenir compte des accents ni des majuscules, dans la liste déjà reçue : aucun appel de plus. Le nombre de résultats est annoncé aux lecteurs d'écran.
- Rien trouvé : « Aucun club à ce nom » et « Vérifiez le nom, ou demandez à votre club s'il utilise Ball Manager. »
- Elle apparaît d'elle-même au septième club. Chercher par ville demanderait de l'enregistrer : hors de ce plan.

## Ce qui a changé depuis la version 1

- « Trouver mon club » remonte tout en haut : c'est ce que cherchent les familles.
- « Inscrire mon club » n'apparaît nulle part tant que le plan 33 n'est pas en ligne.
- Titre qui parle à tous, plus seulement aux dirigeants ; logos des stores ; lien depuis `/login`.

## Google et partage

- Titre : « Ball Manager : votre club de basket ». Description, adresse officielle, première ligne du plan du site.
- Aperçu partagé : la carte du plan 31, avec la marque Ball Manager.
- `/login` sort de Google (`noindex`) : la page d'accueil prend sa place.
- Données structurées `WebSite` et `Organization` : nom, adresse, logo. Rien d'autre.

## Règles

- Vrais composants (`Scoreboard`, `ConvocationCard`, `CoachMatchCard`, `SheetPreview`), données fictives, non cliquables, ignorés par les lecteurs d'écran (chaque texte dit l'essentiel).
- Aucun chiffre, avis, prix ni promesse inventés. Logos des stores : ceux du plan 35.
- Vouvoiement, comme sur `/login`.
- La liste des clubs vient de `GET /public/clubs`, déjà publique (choix du club dans l'app). Le club de démonstration n'y est jamais. API en panne : la page s'affiche sans la liste.

## Rien ne disparaît

| Aujourd'hui | Ensuite |
|---|---|
| `/` sans compte : écran de connexion | Page d'accueil, avec « Se connecter » en haut et en bas |
| `/` avec un compte : club, choix ou plateforme | Identique |
| Lien vers une page du club sans être connecté | Identique : connexion, puis retour à la page demandée |
| Raccourci installé sur le téléphone, connecté | Identique |
| Raccourci installé, déconnecté : écran de connexion | Page d'accueil, puis « Se connecter » : un geste de plus |
| Se déconnecter de l'espace club : écran de connexion | Identique |
| `/login`, `/bienvenue`, `/mot-de-passe-oublie`, aide, confidentialité | Identiques |

## Changes

1. `src/proxy.ts` et `src/config/site.ts` : `/` ouvert **à l'identique seulement** (`PUBLIC_PATHS` compare un début d'adresse : y ajouter `/` ouvrirait tout le site).
2. `src/app/page.tsx` : page d'accueil sans session, comportement actuel avec.
3. `src/features/landing/` : la page et ses données d'exemple.
4. `src/app/sitemap.ts`, `/login`, image partagée, `docs/FONCTIONNALITES.md`.

Aucune modification de l'API, aucun script Supabase, rien dans l'app.

## Validation

- Tests : sans session, `/` s'affiche et toutes les autres pages privées redirigent encore ; avec session, comportement actuel ; API en panne.
- Tests : 1, 6, 7 et 50 clubs ; recherche sans accent ; aucun résultat ; sans JavaScript, les premiers clubs restent accessibles.
- 320, 390, 768 et 1 280 px, clavier, lecteur d'écran, `next build`.
- Compatible avec la protection des scripts (CSP).

## Ordre

Rien ne bloque : la protection (29/12) et le lot Google (30/12) sont en ligne.

## Stop conditions

- Une page privée deviendrait lisible sans compte.
- Une personne connectée verrait la page d'accueil à la place de son club.
