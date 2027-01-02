# Règles d'interface de Ball Manager

**Une seule version, ici, pour le site et l'application.** Validé par le club le 31/12/2026 ([plan 38](../design-plans/38-refonte-app-et-site.md)). Ce document dit les **comportements** ; l'apparence (couleurs, texte, logo) est dans [`MASTER.md`](scsb/MASTER.md) pour le site et dans `docs/DIRECTION_ARTISTIQUE.md` pour l'application, qui renvoie ici et n'en garde pas de copie. Les choix du club, les essais refusés et le détail des écrans sont dans [`CHOIX.md`](CHOIX.md).

**Le principe : une même action se fait, se dit et se montre de la même façon partout.** Qui a appris une page sait se servir des autres. À lire avant toute maquette ou tout changement d'écran.

## 1. La page

| Règle | |
|---|---|
| Une page de liste suit le modèle unique | Titre, vue, filtre, semaine, liste ([plan 38](../design-plans/38-refonte-app-et-site.md)). Sur le site : `ListHeader`, `SegmentedControl`, `FilterBar`, `TeamGrid` |
| Pages sœurs (Matchs, Résultats, Dérogations) | Le titre est la page ouverte. Un **sélecteur en verre** montre les autres : à droite du titre sur ordinateur, dessous sur téléphone (`TabsNav`). Il change de page ; le sélecteur **gris** change la vue de la page. Jamais de trait sous un mot |
| Une fiche (match, équipe, joueur) | Titre, résumé, ligne « vue », cartes |
| Sur ordinateur, une carte n'a pas de moitié vide | Une ligne remplit sa largeur : le repère à gauche, le texte au milieu, **les réponses à droite**. Une seule colonne de cartes ; une colonne étroite à droite pour ce qui est court. Jamais deux colonnes dont l'une peut rester vide. Espace des familles : 1 120 px au plus |
| Ce qui a une date | Une seule carte, jour par jour (`DayList`) : la date en tête de son jour, jamais répétée sur les lignes |
| Un nombre s'écrit une fois | Pas « 1 match » à trois endroits |
| L'action principale | **Une seule par bloc**, noire. Les autres sont grises |
| Ajouter | « + » noir, à droite du filtre. Nulle part ailleurs |
| Rien ne glisse sur le côté | Exceptions : les quatre pages de Réglages sur un petit téléphone (l'application les met sur deux lignes), les derniers matchs, les personnes suivies, les week-ends d'une demande de dérogation, un tableau de statistiques |
| Filtre, vue et semaine | Dans l'adresse sur le site. Gardés au retour d'une fiche, sur le site et l'application |

## 2. Toucher

| Signe | Ce qui se passe |
|---|---|
| **›** | Une autre page s'ouvre |
| **⌄** | Le contenu s'ouvre sur place, ou un choix apparaît |
| **↗** | On quitte Ball Manager (carte, FBI, site de la FFBB) |
| Ligne avec › | Toute la ligne se touche, pas seulement le signe |
| Bouton | Un verbe : « Suivre », « Choisir ». Jamais un mot vague (« OK », « Valider » seul) |

- Zone à toucher : 44 points au moins, 8 entre deux.
- **Deux boutons visibles au plus par ligne.** Au-delà, un bouton « Plus » ouvre un panneau.
- Retour : en haut à gauche, vers la page d'où l'on vient, au même endroit de la liste.
- Un bouton interdit à la personne n'est pas montré. Un bouton impossible pour l'instant reste, grisé, **avec la raison écrite**. Les boutons FBI sont toujours affichés.

## 3. Confirmer

| Situation | Ce qu'on fait |
|---|---|
| Je peux revenir en arrière moi-même (répondre à une convocation, cocher une tâche) | **Aucune question.** C'est fait tout de suite, et « Modifier » reste visible |
| D'autres personnes sont touchées (retirer quelqu'un, envoyer, annuler une séance) | Confirmation, bouton **noir**. Un envoi qui montre d'abord son **aperçu** (convocation, sondage) n'en demande pas une seconde : la phrase au-dessus du bouton dit qui le reçoit |
| C'est définitif (supprimer) | Confirmation, bouton **rouge** |

La confirmation est toujours la même : une question avec le nom (« Supprimer Noa Testeur ? »), une phrase qui dit ce qui change et ce qui ne change pas, un bouton qui répète l'action (« Supprimer Noa »), puis « Annuler ». Panneau du bas sur téléphone, fenêtre au centre sur ordinateur. **Jamais** la fenêtre du navigateur, ni une confirmation dans la ligne, ni « Oui ».

## 4. Répondre à la personne

| Moment | Ce qu'elle voit |
|---|---|
| Elle touche | Le bouton réagit tout de suite, et ne peut pas être touché deux fois |
| Ça dure | Le bouton garde sa taille et dit ce qu'il fait : « Enregistrement… » |
| C'est fait | Un message flottant au-dessus de la barre du bas, 4 secondes : ce qui a été fait, pas « Succès » |
| Ça échoue | Un message **à l'endroit de l'action**, qui reste. Ce qu'elle a saisi n'est jamais perdu |
| L'action est longue (FBI, mise à jour FFBB) | Une ligne d'état qui reste, avec l'heure de début |

## 5. Charger, vide, en panne

| Cas | Règle |
|---|---|
| Première ouverture | La forme de la page en gris. Jamais une page blanche, ni une roue seule |
| Toujours en gris après 0,5 seconde | Le logo BM en gris au centre, traversé lentement par une ombre ; la page derrière s'efface un peu. Un seul à l'écran, jamais pour un morceau de page ni dans un panneau. Ni texte, ni orange |
| Attente courte | Un anneau fin dont la queue s'estompe (`Ring`), avec un libellé qui dit ce qui se fait |
| Mise à jour | L'ancien contenu reste, on ne repasse pas par le gris |
| Vide | « Rien de prévu cette semaine » : ce qui est vide, pourquoi, et une issue utile |
| Vide à cause d'un filtre | Le bouton « Tout afficher » |
| Panne | « Planning indisponible », une phrase simple, « Réessayer ». Jamais « Impossible de… » ni un code |
| Une partie en panne | Seul ce bloc le dit, le reste de la page s'affiche |

## 6. Remplir

- Quelques champs : un panneau. Plus de six, ou une photo : une page.
- Le nom du champ est au-dessus, toujours visible. L'exemple en gris ne le remplace pas. « (facultatif) » sur les champs facultatifs, rien sur les autres.
- L'erreur est **sous le champ**, en mots : « La fin doit être après le début ».
- Un bouton « Enregistrer », en bas, toujours visible, même clavier ouvert.
- Fermer avec des changements non enregistrés : on demande.
- Un choix : sélecteur jusqu'à trois ; grille au-delà ; recherche au-delà de vingt.
- Oui ou non : un interrupteur, qui agit tout de suite. Dans un formulaire à enregistrer : une case, sauf un réglage d'une ligne avec son explication (sondage), en interrupteur.

## 7. Les mots

| On écrit | Pour | On n'écrit pas |
|---|---|---|
| **Enregistrer** | Garder ce qu'on a rempli | Valider, Sauvegarder |
| **Ajouter** | Créer ou rattacher | Créer, Nouveau. Exceptions : « Nouveau sondage », « Nouvelle tâche », « Nouvelle fermeture », « Créer mon compte », et « Créer une dérogation », le mot de FBI |
| **Modifier** | Changer | Éditer, Gérer |
| **Retirer** | Enlever d'une liste, la chose existe encore | Supprimer |
| **Supprimer** | Effacer pour toujours | Retirer, Effacer |
| **Annuler** | Fermer sans rien faire. Pour un match ou une séance, toujours en entier : « Annuler la séance ». Seulement là, l'abandon se dit « Retour » : jamais deux « Annuler » côte à côte | Retour, ailleurs |
| **Fermer** | Quitter un panneau de lecture | OK |
| **Réessayer** | Après une panne | Recharger |

- **Tutoiement** pour les licenciés et les familles, **vouvoiement** dans l'espace du club, l'administration et la page d'accueil publique. Un écran partagé suit l'endroit où il s'ouvre (`useSay`) ; ce que recevra une famille tutoie toujours.
- Écriture qui convient à tous : « Présent·e », « Incertain·e ». Ne jamais accorder à une personne : « Poste libéré », pas « Camille est retirée ».
- Pas de point d'exclamation. Pas de point à la fin d'un titre ou d'un bouton (sauf page d'accueil publique). Pas de titre en capitales.
- « U13 F contre Étoile du Port », et « à Étoile du Port » quand on se déplace. Jamais « @ ». Seule exception : « vs » entre les deux logos de l'affiche du prochain match ; un lecteur d'écran entend « contre ».

## 8. Dates, heures, nombres

| | Format |
|---|---|
| Date | « Samedi 9 janvier, 15:00 ». L'année seulement hors de la saison en cours |
| Dans une petite place | « Sam. 9 janv. » |
| Proche | « Aujourd'hui », « Demain », puis le jour |
| Durée | « 18:00 à 19:30 » ; dans une colonne, la fin en petit dessous |
| Score | « 58 : 41 », le perdant en gris, **le club qui reçoit à gauche**. L'issue est toujours dite avec : pastille, mot, ou nom lu à voix haute |
| Compte | « 8 à pourvoir », « 10 postes remplis sur 18 ». Zéro s'écrit en mots |

Toujours à l'heure du club.

## 9. Les états

Un point et un mot, jamais la couleur seule. **Une couleur, un sens, partout.**

| Couleur | Sens | Mots |
|---|---|---|
| Vert | C'est bon | Complet, Confirmé, Présent·e, Horaire retenu, le mot « Victoire » |
| Ambre | À regarder | Reporté, À pourvoir, Pas connecté, « En attente du club » (l'accès n'est pas encore ouvert) |
| Rouge | Problème, ou définitif | Annulé, Forfait, Conflit, En retard, Supprimer |
| Couleur du club | On attend **ta** réponse | À répondre |
| Gris | En cours, sans suite à donner | En attente, Défaite, Archivé |

La pastille V, D ou N n'est pas un état : noire pour une victoire, grise sinon.

Un match reporté ou annulé garde sa ligne, heure et équipe barrées.

## 10. Mouvement et accessibilité

- Un panneau monte du bas, une page arrive de la droite, un contenu s'ouvre sur place. Moins de 0,35 seconde.
- « Réduire les animations » et « Réduire la transparence » : toujours respectés.
- Texte à 4,5:1 au moins. Texte agrandi jusqu'à 1,6 fois sans rien couper.
- Tout se fait au clavier sur le site. Chaque icône seule a un nom pour les lecteurs d'écran.

## 11. Le site et l'application

Mêmes pages, mêmes mots, mêmes états, même ordre. Une évolution se fait des deux côtés, ou la PR dit pourquoi. Différences permises : navigation en haut ou à gauche sur ordinateur, fenêtre au centre au lieu du panneau, tirer pour actualiser et vibration légère dans l'application.

## À chaque changement d'écran

À copier dans la PR :

- [ ] La page suit le modèle ; aucun composant nouveau si un composant commun existe
- [ ] Chargement, vide, panne, filtre sans résultat
- [ ] Confirmation et message selon les tableaux 3 et 4
- [ ] Mots, dates et états selon les tableaux 7, 8 et 9
- [ ] 320, 390 et 1 280 px, clavier, texte agrandi, animations réduites
- [ ] Même chose de l'autre côté (site ou application), ou raison écrite
- [ ] Rien de retiré sans accord ; cette page mise à jour si une règle change

**Une règle ne se contourne pas dans un écran : on la change ici, pour tous, ou on la respecte.**

## Ce que la machine vérifie

| Règle | Contrôle | Depuis |
|---|---|---|
| Jamais la fenêtre du navigateur pour confirmer | ESLint `no-alert` (site) | Étape 1 |
| Aucun tutoiement dans l'espace du club ni la plateforme, écrans partagés compris (le test suit les imports depuis ces pages) | `src/lib/ui/tone.test.tsx` (site) | Étape 4 |
| Aucun mot « on n'écrit pas » (« Impossible de », « synchronisation », « Erreur », « OK », « vs » hors de l'affiche du prochain match, point au milieu) | `src/lib/ui/words.test.ts` (site) | Étape 4 |
| Le bouton d'une confirmation dit toujours ce qu'il fait | Texte obligatoire dans `Dialog.tsx` (site) | Étape 4 |
| Pas de date mise en forme hors de l'outil commun ; pas de couleur en dur dans un écran | À poser après la mise en ligne | |

## Ce qui n'est pas uniforme aujourd'hui

| Constat | Preuve | À faire |
|---|---|---|
| Une confirmation à part sur le site | « Se déconnecter partout » est un panneau (`SignOutEverywhereSheet.tsx`), car il propose aussi de changer le mot de passe | Gardé |
| « C'est fait » : flottant sur le site, bandeau en haut dans l'application | `Toast.tsx` (16 fichiers) ; `Banner` vert (`tables/index.tsx:71`, `derogations/[requestId].tsx:81`) | Message flottant dans l'application aussi |
| Ouvrir une page : flèche ou chevron | Site : 24 fichiers avec flèche, 24 avec chevron | Chevron |
| Dates mises en forme écran par écran | 44 fichiers sur le site, 21 dans l'application | Un outil par dépôt |

Chaque écart est corrigé quand son écran est retouché, pas avant.
