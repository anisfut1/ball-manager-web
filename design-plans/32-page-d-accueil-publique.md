# 32. Une page d'accueil publique pour www.ball-manager.fr

Statut : **à valider, avec ses maquettes** (version 3 du 31/12/2026). Rien n'est codé. Le plan 33 (« Inscrire mon club ») est dans `ball-manager-back`, `docs/plans/`.

## Constat

- `www.ball-manager.fr` renvoie toute personne non connectée vers l'écran de connexion (`src/proxy.ts`). Rien n'y dit ce qu'est Ball Manager.
- Google n'a donc à montrer que « Connexion ».
- Une famille sans compte lit « créez-le depuis la page de votre club », sans lien pour la trouver.

## Ce qui change

Retour du club (31/12) : la page ne doit pas ressembler à une page fabriquée par une IA. Donc aucun slogan, aucune colonne d'arguments, aucune carte de démonstration : une question utile, de vrais résultats, un texte simple.

Une personne **non connectée** voit, sur `/`, dans cet ordre :

1. **En-tête** : la marque et « Se connecter » (lien souligné, pas un bouton).
2. **Trouver mon club** : le titre de la page. Chaque club sur une ligne, avec son logo et trois liens : Matchs, Résultats, Créer mon compte. En dessous : « Pas besoin de compte pour voir les matchs. Il en faut un pour répondre au coach, s'inscrire à une table ou suivre ses enfants. »
3. **Derniers résultats**, sur fond nuit, de bord à bord : cinq vrais résultats, présentés comme le tableau d'affichage du gymnase (`.night-scope`, `.team-caps`, `type-numeric` ; vainqueur en blanc, l'autre en `.board-dim`). « Tout voir » mène aux résultats du club.
4. **À quoi sert Ball Manager** : deux courts paragraphes. **Sur téléphone** : une phrase et les logos des stores (plan 35).
5. **Pied de page** : aide, confidentialité, suppression de compte, « indépendant de la FFBB ».

Une personne **connectée** ne voit aucune différence.

`/login` : « la page de votre club » devient un lien vers la liste. « Aucun club pour l'instant » montre la même liste.

### Selon le nombre de clubs

| Clubs | Liste | Derniers résultats |
|---|---|---|
| 1 | Une ligne | Les cinq derniers du club |
| 2 à 6 | Une ligne chacun | Les cinq plus récents, tous clubs confondus |
| 7 et plus | Champ « Nom du club », les 6 premiers par ordre alphabétique, « Voir les 50 clubs » | Masqués : il faudrait une route de l'API qui les réunisse, à faire à ce moment-là |

- La recherche porte sur le nom, sans accents ni majuscules, dans la liste déjà reçue. Le nombre de résultats est annoncé aux lecteurs d'écran. Rien trouvé : « Aucun club à ce nom ».
- Résultats : `GET /public/clubs/{slug}/matches`, déjà publique, lue par le serveur et gardée cinq minutes. Ni nom de joueur, ni photo. Aucun résultat, ou API en panne : le bloc n'apparaît pas.

## Google et partage

- Titre : « Ball Manager : votre club de basket ». Description, adresse officielle, première ligne du plan du site.
- Aperçu partagé : la carte du plan 31, avec la marque Ball Manager.
- `/login` sort de Google (`noindex`) : la page d'accueil prend sa place.
- Données structurées `WebSite` et `Organization` : nom, adresse, logo. Rien d'autre.

## Règles

- Rien d'inventé : clubs et résultats viennent de l'API. Mêmes couleurs, police et chiffres que le reste du site (`src/app/globals.css`), aucun style nouveau.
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
3. `src/features/landing/` : la page, la liste avec sa recherche, le tableau des résultats.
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
