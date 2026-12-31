# Plan 24 : page Planning, quatre défauts corrigés, écran conservé

Dépôts : `ball-manager-web` (f728b4f), `ball-manager-app` (3954954). Aucun changement d'API. Statut : **réduit et validé par le club le 25/12/2026, en ligne.**

Une refonte avait été proposée avec maquettes (une ligne par rendez-vous, boutons par équipe, deux colonnes). Le club n'y a pas vu de bénéfice : l'écran actuel est clair, la refonte est **abandonnée**. Seuls quatre défauts sont corrigés. Mêmes cartes, mêmes filtres, même ordre.

## Corrections

| Défaut | Correction | Où |
|---|---|---|
| Un match reporté s'affiche comme maintenu | Badge « Reporté », heure barrée. Un forfait porte aussi son badge, heure non barrée | Site, app |
| App : une séance à plus de 14 jours, ou passée, s'ouvre sur « Séance introuvable » pour une famille | La fiche reprend la séance déjà chargée par le planning : équipe, jour, heures, lieu, « Annulé » | App |
| Plusieurs enfants : rien ne dit lequel est concerné | « U13 F (Lina) », seulement si l'appareil suit plusieurs personnes ; pas dans l'onglet Planning d'une équipe | Site, app |
| Revenir d'un match ramène à la semaine en cours | Semaine et filtres gardés dans l'adresse (`semaine`, `type`, `equipe`) | Site |

## Limites

- Une séance lointaine ouverte par un lien, sans passer par le planning, reste « introuvable » : l'API n'a pas de détail de séance pour une famille.
- Les prénoms viennent de « À faire ». S'ils ne chargent pas, le planning s'affiche sans eux.
