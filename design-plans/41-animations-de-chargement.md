# Plan 41 : animations de chargement

Statut : **proposé le 01/01/2027**, à valider. Demande du club du 31/12/2026 : repartir du logo BM animé de la page d'accueil.

Maquette animée (données fictives) : [chargements](41-chargements.gif).

| Moment | Aujourd'hui | Proposé |
|---|---|---|
| Bouton, petite attente, action longue (FBI, FFBB) | Un rond qui tourne | Un ballon qui tourne, de la couleur du texte. Le libellé dit toujours ce qui se fait |
| Page qui s'ouvre | La forme de la page en gris, avec un reflet | Pareil : c'est ce qui paraît le plus rapide |
| Page encore en gris après 1,5 seconde | Rien de plus | Une pastille en verre en bas : **A**, les lignes du ballon se tracent dans le logo BM ; ou **B**, un ballon qui rebondit. « Encore un instant » |
| Ouverture de l'application | Logo animé (plan 37) | Pareil |
| Tirer pour actualiser | La roue du téléphone | Pareil : la changer demanderait un module de plus |

**Conseil : A.** C'est le logo de la page d'accueil, et son mouvement est plus calme. B attire l'œil pendant une attente.

Règles :
- Jamais plus d'une animation de logo à l'écran, et jamais avant 1,5 seconde : une page rapide ne la montre pas.
- Elle ne retarde rien : elle part dès que la page est là.
- « Réduire les animations » : ballon fixe, logo fixe.
- L'orange n'est que dans le logo. Les lecteurs d'écran entendent « Chargement », pas l'animation.
- Site : CSS seul, sans bibliothèque. Application : `react-native-reanimated` et `react-native-svg` s'ils y sont déjà, sinon l'image animée déjà utilisée à l'ouverture.

Lots : 1. site ; 2. application, dans la 1.1.0. Rien n'est retiré, l'API ne change pas.
