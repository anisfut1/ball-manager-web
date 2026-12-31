# 37. Le logo BM s'anime à l'ouverture de l'application

Statut : **validé et codé le 31/12/2026**, dans [`ball-manager-app`](https://github.com/anisfut1/ball-manager-app/blob/main/docs/MOBILE_ARCHITECTURE.md). Essayé avec succès sur un iPhone et un Android ; envoi en attente.
Maquette à jouer : [`37-ouverture-app.html`](37-ouverture-app.html) (toucher pour rejouer).

## Constat

- À l'ouverture, le téléphone affiche le logo BM fixe sur fond noir, puis l'application apparaît d'un coup.
- La page d'accueil du site a un logo animé (plan 32) ; l'application, non.
- Le logo fixe est affiché par le téléphone lui-même, avant que l'application démarre. On ne peut pas l'animer, ni le retirer sans nouvelle version sur les stores.

## Ce qui change

L'animation **part du logo fixe**, sans coupure. Elle dure 2 secondes, puis l'application apparaît en 0,3 seconde.

1. Le M rentre derrière le B, et le B redevient un ballon.
2. Le ballon rebondit une fois en tournant sur lui-même.
3. Ses traits redeviennent le B, le M ressort. Le logo est un peu plus grand qu'au départ.
4. L'application apparaît.

Ce n'est pas l'animation du site : là-bas le ballon tombe du haut. Ici, il aurait fallu faire disparaître le logo déjà affiché pour le reconstruire.

## Quand elle se joue

| Situation | Ce qui se passe |
|---|---|
| Première ouverture de la journée | L'animation |
| Ouvertures suivantes du même jour | Comme aujourd'hui |
| Retour dans l'application déjà ouverte | Comme aujourd'hui |
| Ouverture par une notification ou un lien | Comme aujourd'hui : la personne vient pour quelque chose de précis |
| « Réduire les animations » activé sur le téléphone | Comme aujourd'hui |
| Lecteur d'écran (VoiceOver, TalkBack) actif | Comme aujourd'hui |
| On touche l'écran pendant l'animation | Elle s'arrête, l'application apparaît |
| L'image ne se charge pas en une demi-seconde | Comme aujourd'hui, et on ne réessaie pas avant le lendemain |

**Le temps d'attente.** L'application se charge derrière l'animation. Une fois par jour, une personne attend donc deux à trois secondes de plus au maximum, et un toucher les passe. Une animation ne doit jamais bloquer l'ouverture : une limite de temps la ferme dans tous les cas.

## Rien ne disparaît

Mêmes écrans, même connexion, même écran « Mets l'app à jour ». Le logo fixe du téléphone reste.

## Comment c'est fait

- **Une image animée** (WebP, environ 650 Ko), fabriquée image par image à partir des tracés du logo, lue par `expo-image`, déjà dans l'application.
- **Donc par mise à jour à distance**, sans passer par les stores. Aucun module ajouté, `app.config.ts` et `package-lock.json` inchangés. Elle atteint les téléphones en version 1.0.11 ; elle se télécharge à une ouverture et se voit à la suivante.
- Écarté : dessiner le logo en direct (`react-native-svg`). Il faudrait une nouvelle version sur les stores pour le même résultat à l'écran.

### Changements (`ball-manager-app`)

1. `assets/images/opening-logo.webp`, et `scripts/opening-logo/` : de quoi la refabriquer.
2. `src/features/opening/` : `OpeningLogo` (l'image par-dessus l'application, sur le même noir `#111111`, à la taille exacte du logo fixe), `should-play.ts` (les règles du tableau, calcul pur) et le jour de la dernière lecture.
3. `src/app/_layout.tsx` : le logo fixe s'efface quand la première image animée est affichée, pas avant.
4. L'animation est ignorée des lecteurs d'écran, et la barre d'état reste lisible sur le noir.

## Validation

- **Tests** : chaque ligne du tableau ; la limite de temps ; un toucher ; rien n'est rejoué au retour dans l'application ; notification reçue au démarrage ouverte au bon écran.
- **Sur de vrais appareils avant l'envoi à tous**, par le canal d'essai (`npm run update:preview`) : un iPhone et un Android. À regarder : pas de saut entre le logo fixe et l'animation, fluidité, durée ressentie. **Je ne peux pas le vérifier d'ici.**

## Points d'arrêt

- Le passage du logo fixe à l'animation se voit sur un des deux téléphones (Android 12 et plus affiche son logo de démarrage à sa façon) et ne se corrige pas par la taille : on s'arrête et on en parle.
- L'image animée saccade sur un téléphone ancien : on réduit, ou on renonce sur Android.
- Un module natif devient nécessaire : retour à la validation, car cela passe par les stores.
