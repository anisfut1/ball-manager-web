# Plan 42 : l'accueil et les tables, plus courts

Statut : **validé le 02/01/2027** par le club, après l'essai de la 1.1.0. **Codé sur le site** (branche `claude/accueil`, pas en ligne) ; l'application suit. Différences avec les maquettes : [`CHOIX.md`](../design-system/CHOIX.md).

Maquettes (données fictives) : [accueil](42-accueil.png), [tables](42-tables.png).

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

## La page Tables
1. **Le podium de la saison**, en verre, en tête : les trois premiers, puis son rang et l'écart avec le podium. « Classement » ouvre la page entière.
2. **Ta prochaine table**, avec sa date.
3. Tous, postes libres (ou à pourvoir, conflits) ; le filtre des équipes devient un bouton rond à côté.
4. Le week-end, flèches et choix de la date comme aujourd'hui.
5. **Un match, une carte, quatre postes visibles sans rien ouvrir** : un visage, ou « + Libre ». Le sien est en noir. Un match complet tient sur une ligne et s'ouvre d'un toucher.
6. Toucher « + » demande confirmation, pour la bonne personne de la famille. Un coach ou un responsable y trouve le panneau « Qui chronomètre ? » d'aujourd'hui. Toucher un poste pris : se retirer, ou changer la personne.
7. Administrateur : « Accès » en bas.

Mêmes droits, mêmes refus de l'API (un seul poste par personne et par match, conflit d'horaire), match reporté ou annulé signalé comme aujourd'hui.

Chargement : le logo après 0,5 seconde au lieu de 1,5.

## Ce qui disparaît de l'accueil, et où le retrouver
| Retiré | Où |
|---|---|
| « À faire », « Déjà fait », « Mon agenda » | Réunis dans « Mon planning » |
| Boutons « Mon équipe » et « Mon planning » | Onglet « Équipe » ; « Tout voir » |
| Ligne « Lina Martin, joue en U13 F » quand il y a plusieurs personnes | Déjà écrit sur les pastilles |
| « % de victoires » et « Plus large victoire » | Page Résultats de l'équipe, et page de l'équipe |
| Journée et compétition, sur les lignes du planning | Sur la photo du prochain match, et sur la fiche |
| Maillots et table, en boutons sous chaque match du coach | Fiche du match, « Préparer le match » |

Aucun changement d'API ni de droit.
