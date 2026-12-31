# 32. Une page d'accueil publique pour www.ball-manager.fr

Statut : **en ligne depuis le 31/12/2026** (version 4). Le plan 33 (« Inscrire mon club ») est dans `ball-manager-back`, `docs/plans/`.

## Constat

- `www.ball-manager.fr` renvoie toute personne non connectée vers l'écran de connexion (`src/proxy.ts`). Rien n'y dit ce qu'est Ball Manager.
- Google n'a donc à montrer que « Connexion ».
- Une famille sans compte lit « créez-le depuis la page de votre club », sans lien pour la trouver.

## Ce qui change

Direction retenue avec le club (31/12), après plusieurs essais écartés : **épurée, façon produit Apple, avec du verre liquide**. Écartés : slogans, titres en majuscules, grands aplats noirs ou orange, résultats sur cette page.

Une personne **non connectée** voit, sur `/`, dans cet ordre :

1. **Barre flottante en verre** : la marque et « Se connecter ».
2. **« Trouvez votre club. »**, « Matchs, convocations et entraînements, au même endroit. », précédés du **logo BM animé** (ci-dessous). Le ou les clubs viennent dessous, dans un panneau de verre.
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

### Le logo animé, identité de BM

Demande du club (31/12) : créer le B avec les traits du ballon, sur le site et dans l'app. Maquette jouable : [`32-logo-anime.html`](32-logo-anime.html).

1. Un ballon dessiné en trait orange tombe, rebondit deux fois et tourne (vraies lignes d'un ballon, calculées en 3D).
2. Il s'arrête. Le bord, un méridien et l'équateur glissent chacun à leur place dans le logo ; les autres lignes s'effacent.
3. Le noir du B se remplit de gauche à droite, puis le M sort de derrière.
4. Un reflet de lumière traverse le logo une seule fois (demande du club). 4,2 secondes en tout, puis plus rien ne bouge.

- Site : une fois par visite, rejouée si on touche le logo. Tracé SVG, sans bibliothèque ni vidéo.
- Mouvement réduit demandé par l'appareil : logo final tout de suite. Le texte et le club sont utilisables dès le départ, sans attendre la fin.
- App : même animation à l'ouverture, B et M blancs sur noir, seulement au premier lancement de la journée et sans jamais retarder l'accueil. **Dans un second temps**, plan à part dans `ball-manager-app` : le dessin vectoriel animé demande un module natif (`react-native-svg` n'y est pas), donc une nouvelle version sur les stores.

### Le verre

- Partout : `backdrop-filter` (flou, saturation), reflets en `box-shadow`. Fond assombri sous le texte blanc : 4,5:1 au moins, mesuré sur l'image.
- Légende sur la photo du panier : verre sombre (`rgb(18 15 13 / 0.58)`, flou 26 px), photo assombrie en bas, titre 33 px et texte 20 px (28 et 18,5 px sur téléphone). Retour du club : le premier verre, trop clair, ne se lisait pas.
- Pas de bord qui courbe l'arrière-plan (essayé en maquette, Chrome seulement) : depuis que le logo a remplacé la photo du ballon, il n'y a plus rien à courber derrière le verre.
- `prefers-reduced-transparency` : panneaux opaques. `prefers-reduced-motion` : aucune animation.
- Police Inter, servie par le site, pour cette page seulement.

### Images

Unsplash (licence gratuite, usage commercial), marques effacées, servies par le site en WebP ou AVIF : `photo-1628779238951-be2c9f2a59f4` (panier). Aucune personne reconnaissable. Remplaçables par des photos du club.

## Google et partage

- Titre : « Ball Manager : votre club de basket ». Description, adresse officielle, première ligne du plan du site.
- Aperçu partagé : une carte claire, logo et titre (`public/partage-ball-manager.png`).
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
| Licencié reconnu sur ce navigateur, sans session d'espace club : écran de connexion | L'accueil de son club (repère `bm-home-club`, le nom du club et rien d'autre, effacé à la déconnexion ou s'il n'y est plus reconnu ; ignoré si le club n'est plus actif) |
| Raccourci installé, déconnecté : écran de connexion | Page d'accueil, puis « Se connecter » : un geste de plus |
| Se déconnecter de l'espace club : écran de connexion | Identique |
| `/login`, `/bienvenue`, `/mot-de-passe-oublie`, aide, confidentialité | Identiques |

## Changes

1. `src/proxy.ts` : `/` ouvert **à l'identique seulement** (`PUBLIC_PATHS` compare un début d'adresse : y ajouter `/` ouvrirait tout le site).
2. `src/app/page.tsx` : page d'accueil sans session ; `connected-home.tsx` : comportement actuel avec. `src/app/loading.tsx` retiré : il cachait la page d'accueil tant que le JavaScript n'était pas là.
   La page n'attend pas la liste des clubs plus de 2,5 secondes.
3. `src/features/landing/` : la page, la recherche, le verre, la photo.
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

## Après relecture (31/12/2026)

- Le ballon de la photo porte le logo BM comme un marquage d'origine : encre noire des coutures, grain du cuir visible, sur le panneau gauche.
- « Se connecter » est aussi en bas de page.
- Le licencié reconnu n'est envoyé chez lui que si son club est encore actif.
