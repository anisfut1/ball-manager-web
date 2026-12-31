# 32. Une page d'accueil publique pour www.ball-manager.fr

Statut : **à valider, avec ses maquettes** (version 4 du 31/12/2026). Rien n'est codé. Le plan 33 (« Inscrire mon club ») est dans `ball-manager-back`, `docs/plans/`.

## Constat

- `www.ball-manager.fr` renvoie toute personne non connectée vers l'écran de connexion (`src/proxy.ts`). Rien n'y dit ce qu'est Ball Manager.
- Google n'a donc à montrer que « Connexion ».
- Une famille sans compte lit « créez-le depuis la page de votre club », sans lien pour la trouver.

## Ce qui change

Direction retenue avec le club (31/12), après plusieurs essais écartés : **épurée, façon produit Apple, avec du verre liquide**. Écartés : slogans, titres en majuscules, grands aplats noirs ou orange, résultats sur cette page.

Une personne **non connectée** voit, sur `/`, dans cet ordre :

1. **Barre flottante en verre** : la marque et « Se connecter ».
2. **« Trouvez votre club. »**, « Matchs, convocations et entraînements, au même endroit. », et un vrai ballon photographié, détouré. Le ou les clubs sont posés dessus, dans un panneau de verre.
3. **« Une convocation arrive, vous répondez. »** : une convocation dans un téléphone (joueurs et parents) ; une photo de panier avec légende en verre (coachs et dirigeants).
4. **« Aussi sur votre téléphone. »** : logos des stores (plan 35).
5. **Pied de page** : aide, confidentialité, suppression de compte, « indépendant de la FFBB ».

Une personne **connectée** ne voit aucune différence. `/login` : « la page de votre club » devient un lien vers cette page.

### Selon le nombre de clubs

| Clubs | Affichage |
|---|---|
| 1 | Une capsule de verre : logo, nom, « Ouvrir la page du club » |
| 2 à 6 | Un panneau de verre, une ligne par club |
| 7 et plus | Champ « Nom de votre club » et « Voir les 50 clubs » ; résultats dans un panneau clair |

Recherche sur le nom, sans accents ni majuscules, dans la liste déjà reçue ; nombre de résultats annoncé aux lecteurs d'écran ; sinon « Aucun club à ce nom ».

### Le verre

- Partout : `backdrop-filter` (flou, saturation), reflets en `box-shadow`. Fond assombri sous le texte blanc : 4,5:1 au moins, mesuré sur la partie la plus claire du ballon.
- Chrome et Edge en plus : bord qui courbe l'arrière-plan (filtre SVG `feDisplacementMap`). Safari et iPhone gardent le verre sans cette déformation.
- `prefers-reduced-transparency` : panneaux opaques. `prefers-reduced-motion` : aucune animation.
- Police Inter, servie par le site, pour cette page seulement.

### Images

Unsplash (licence gratuite, usage commercial), marques effacées, servies par le site en WebP ou AVIF : `photo-1521412644187-c49fa049e84d` (ballon), `photo-1628779238951-be2c9f2a59f4` (panier). Aucune personne reconnaissable. Remplaçables par des photos du club.

## Google et partage

- Titre : « Ball Manager : votre club de basket ». Description, adresse officielle, première ligne du plan du site.
- Aperçu partagé : la carte du plan 31, avec la marque Ball Manager.
- `/login` sort de Google (`noindex`) : la page d'accueil prend sa place.
- Données structurées `WebSite` et `Organization` : nom, adresse, logo. Rien d'autre.

## Règles

- Les clubs viennent de l'API ; la convocation montrée est un exemple, ignorée par les lecteurs d'écran.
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
3. `src/features/landing/` : la page, la recherche, le verre, les deux images.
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
