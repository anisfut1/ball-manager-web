# 38. Refaire l'application et le site avec la direction de la page d'accueil

Statut : **à valider, avec ses maquettes** (31/12/2026). Rien n'est codé.
Maquettes : [`38-maquettes/`](38-maquettes/index.html), douze écrans, données fictives.

## L'idée

La page d'accueil (plan 32) a trouvé le ton : sobre, clair, soigné, avec le logo BM. Le reste est encore dans « le tableau d'affichage » (blocs nuit, orange partout, bordures, pastilles colorées). On passe tout à la même direction. Elle remplace la précédente dans [`MASTER.md`](../design-system/scsb/MASTER.md).

## Les règles

| Sujet | Aujourd'hui | Proposé |
|---|---|---|
| Fond | Gris bleuté, blocs bleu nuit | Blanc cassé, cartes blanches sans bordure. Plus aucun bloc nuit |
| Action principale | Orange | **Noire**, une par bloc |
| Couleur du club | Boutons, filtres, onglets, icônes | Rare : blason, pastille de nombre, « on attend ta réponse », lueur derrière une carte importante |
| Navigation | Barre pleine, bandeau bleu nuit | **Verre flottant** : en bas sur téléphone, en haut sur le site des familles, à gauche dans l'espace du club |
| Texte | Archivo (site), police du téléphone (app) | Inter partout, grands titres serrés |
| État (reporté, complet, conflit) | Étiquette colorée | Point de couleur et mot |
| Victoire, défaite | Vert, rouge | Noir, gris clair. Le mot « Victoire » reste en vert |
| Photo | Aucune | Le panier, sur le prochain match de l'accueil **seulement** |
| Coins | 8 à 16 | Boutons ronds, cartes 26 |

Chaque club garde sa couleur, choisie dans ses réglages. Le texte coloré reste assombri jusqu'à un contraste de 4,5:1.

## Ce qui bouge

- **Accueil** : « À faire » passe juste après le prochain match, avant le bilan et les derniers scores.
- **Matchs** : trois rangées de filtres deviennent une rangée et un bouton de filtres. Domicile et Extérieur sont dans ce bouton.
- **Matchs, Résultats, Dérogations** : les onglets deviennent le titre de la page.
- **Compte à rebours** : sans les secondes.

## Rien ne disparaît

Mêmes écrans, mêmes adresses, mêmes droits, mêmes boutons, mêmes textes. Avant de coder chaque écran, sa liste de boutons et d'informations est relevée, puis cochée à la fin. Boutons FBI toujours affichés. Une maquette ne montre pas tout : ce qui n'y figure pas est **gardé**, et signalé dans la PR.

## Étapes

Le site d'abord dans une copie d'essai, pour ne jamais mélanger les deux styles en ligne.

| Étape | Contenu |
|---|---|
| 1 | Les bases : couleurs, texte, boutons, cartes, navigation, états vides, erreurs, chargement (site et app) |
| 2 | Familles : accueil, matchs, fiche de match, résultats, équipe, planning, tables, profil, connexion |
| 3 | Coachs : convocation, entraînements, présences, sondages, dérogations |
| 4 | Club et administration : tableau de bord, licenciés, tables, suivi, réglages, intégrations ; plateforme |
| 5 | Emails, images de partage, captures des stores |

Chaque étape a ses maquettes avant/après des écrans qui manquent ici, une PR à relire, et la documentation à jour. La mise en ligne se fait en une fois, étapes 1 à 4 réunies.

## Application : une nouvelle version sur les stores

Le vrai verre flou demande un module natif (`expo-blur`, version de notre SDK 57). Une refonte complète mérite de toute façon une version **1.1.0**, relue par Apple et Google. Le logo animé (plan 37), déjà prêt, partirait avec elle, ou avant par mise à jour à distance.

## Validation

- Chaque écran à 320, 390, 820 et 1 280 px, au clavier, avec texte agrandi, sans animation, et sans transparence.
- Contraste mesuré, y compris avec une couleur de club claire et une foncée.
- Un club sans logo, une famille de trois enfants, un coach de deux équipes, une liste vide, une panne.
- Un iPhone et un Android anciens : la barre en verre ne doit pas faire saccader le défilement. Sinon, barre blanche pleine sur ces téléphones.

## Points d'arrêt

- Une information n'a plus de place dans la nouvelle mise en page : on demande, on ne coupe pas.
- Une page d'administration dense devient plus longue à parcourir : on resserre les lignes au lieu de suivre la règle.

## Remplace

`MASTER.md` §1 et §2 (site) et `docs/DIRECTION_ARTISTIQUE.md` (app), réécrits à l'étape 1.
