# Plan 42 : l'accueil et les tables, plus courts

Statut : **proposé le 02/01/2027**, après l'essai de la 1.1.0 par le club. Site et application.

Maquette : [accueil et tables](42-accueil.png) (données fictives).

## Ce qui n'allait pas
- Le même rendez-vous s'affichait jusqu'à trois fois : « À faire », « Déjà fait », « Mon agenda ». Le prochain match aussi, dans la photo puis dans la liste.
- Bilan de la saison et tables après quatre écrans de défilement ; chez un coach, encore plus bas.
- Tables : « Classement » sous toute la liste des matchs.
- L'animation de chargement attendait 1,5 seconde.

## Le nouvel ordre
1. Les personnes.
2. **Prochain match** : « vs », les deux logos dans la plaque, au-dessus de chaque équipe. **Sa réponse est juste dessous** : convocation et disponibilité pour une famille, confirmés et relance pour un coach.
3. **La saison** : une ligne par équipe (victoires, défaites, cinq derniers) et une ligne « Tables de marque » (tenues, rang).
4. Administrateur et coach : « Administration du club », « Ma checklist » (se déplie).
5. **Mon planning** : une seule liste, réponses comprises. Sans réponse : les trois boutons. Répondu : la réponse et « Modifier ». Coach : une ligne par match et l'action du moment ; le reste (table, maillots) est sur la fiche du match.
6. Sondages, derniers matchs, raccourcis.

Tables : le classement en haut, les trois premiers et son propre rang.

Chargement : le logo après 0,5 seconde au lieu de 1,5.

## Ce qui disparaît de l'accueil, et où le retrouver
| Retiré | Où |
|---|---|
| « À faire », « Déjà fait », « Mon agenda » | Réunis dans « Mon planning » |
| Boutons « Mon équipe » et « Mon planning » | Onglet « Équipe » ; « Tout voir » |
| Ligne « Lina Martin, joue en U13 F » quand il y a plusieurs personnes | Déjà écrit sur les pastilles |
| « % de victoires » et « Plus large victoire » | À déplacer sur la page Résultats de l'équipe |
| Maillots et table, en boutons sous chaque match du coach | Fiche du match, « Préparer le match » |

Aucun changement d'API ni de droit.
