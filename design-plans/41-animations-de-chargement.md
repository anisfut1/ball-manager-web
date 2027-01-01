# Plan 41 : animations de chargement

Statut : **validé le 01/01/2027** (« C, le reflet »), site et application. Demande du club du 31/12/2026 : repartir du logo BM animé de la page d'accueil.

Maquettes : [le reflet](41-reflet.gif), [les boutons](41-boutons.gif).

| Moment | Avant | Maintenant |
|---|---|---|
| Bouton, petite attente, action longue (FBI, FFBB) | Un rond à trait plein | Un **anneau fin** dont la queue s'estompe, de la couleur du texte. Le libellé dit toujours ce qui se fait |
| Page qui s'ouvre | La forme de la page en gris, avec un reflet | Pareil |
| Page encore en gris après 1,5 seconde | Rien de plus | **Le logo BM en gris au centre, traversé lentement par une ombre.** La page en gris s'efface un peu derrière |
| Ouverture de l'application | Logo animé (plan 37) | Pareil |
| Tirer pour actualiser | La roue du téléphone | Pareil |

Mesures : logo de 104 de large, gris `#d3d3da`, encre `#1c1c1e` ; un passage de 2,2 secondes, puis 1,4 de repos ; page derrière à 55 %. Anneau de 18, trait de 2, un tour en 0,9 seconde.

Règles :
- Un seul logo à l'écran, jamais avant 1,5 seconde, et il ne retarde rien.
- Ni texte, ni pastille, ni orange.
- « Réduire les animations » : logo fixe, anneau fixe et visible.
- Les lecteurs d'écran entendent « Chargement », pas l'animation.
- Site : CSS seul. Application : aucun module natif de plus (image animée, comme à l'ouverture).

## Écartées
| Proposition | Raison du club |
|---|---|
| Lignes orange tracées dans le logo, dans une pastille « Encore un instant » | « Plus design Apple, sobre et classe » |
| Ballon orange qui rebondit ; petit ballon dans les boutons | Idem |
| Filet noir en haut de l'écran ; ballon en trait fin qui tourne | Le reflet préféré |
