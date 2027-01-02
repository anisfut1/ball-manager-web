# Les choix de la refonte, et le détail des écrans

**La base commune du site et de l'application** ([plan 38](../design-plans/38-refonte-app-et-site.md)). On y trouve ce qui a été retenu, ce qui a été refusé et pourquoi, puis chaque écran refait avec ses mesures. À lire avant de refaire un écran d'un côté ou de l'autre : une proposition déjà refusée ne revient pas.

| Pour savoir | Lire |
|---|---|
| Comment ça se comporte, avec quels mots | [`REGLES_UI.md`](REGLES_UI.md) |
| Couleurs, texte, formes, logo du site | [`scsb/MASTER.md`](scsb/MASTER.md) |
| Les mêmes, traduits pour l'application | `docs/DIRECTION_ARTISTIQUE.md` de `ball-manager-app` |
| **Pourquoi c'est comme ça, et à quoi ressemble chaque écran** | Ici |

Maquettes : [`design-plans/38-maquettes/`](../design-plans/38-maquettes/index.html) (`index.html?k=<clé>`), données fictives.

## 1. Ce que le club aime, ce qu'il refuse

| Retenu | Refusé | Pourquoi |
|---|---|---|
| Sobre, clair, élégant, dans l'esprit d'Apple et de Samsung | Tout ce qui fait « page fabriquée par une IA » : slogan, colonnes d'arguments, icônes partout | Le logo et la clarté font l'identité |
| Beaucoup de blanc, cartes blanches sur blanc cassé | Blocs bleu nuit, grands aplats noirs, bordures | Trop lourd, daté |
| Bouton principal **noir**, un par bloc | Boutons orange | « Trop d'orange ». La couleur du club devient un signal : on attend ta réponse |
| Verre pour ce qui flotte | Verre partout | Un effet qui sert à distinguer ne sert plus s'il est partout |
| Titres en minuscules, Inter | Titres en capitales, deuxième police | Lisibilité |
| Une carte remplie sur toute sa largeur | Deux colonnes dont l'une reste vide | « Un vide à droite, c'est pas propre », même sur un écran moyen |
| Une même action, pareille partout | Un style par écran | Chacun doit s'y retrouver |
| Tout garder : informations, actions, boutons FBI | Retirer pour faire plus propre | « Ne me supprime pas des fonctions sans réfléchir » |

## 2. Les choix, un par un

| Sujet | Essayé | Choisi |
|---|---|---|
| Pages sœurs (Matchs, Résultats, Dérogations) | Trait sous le mot ; A, les pages écrites en grand dans le titre | **B** : le titre est la page ouverte, un sélecteur en verre à côté (dessous sur téléphone) |
| Filtres | Rangées de pastilles à faire glisser | **Un seul bouton de filtre**, qui dit ce qui est choisi ; équipes en grille dans un panneau |
| Cartes sur ordinateur | Deux ou trois colonnes de cartes | **Une colonne**, une ligne par élément : repère à gauche, texte au milieu, réponse à droite |
| « À faire », « Déjà fait », « Mon agenda » | Une carte par chose à faire ; puis trois listes, où le même rendez-vous revenait jusqu'à trois fois | **Une seule liste, « Mon planning »**, jour par jour, réponses comprises (plan 42) |
| Affiche du prochain match | « contre », les logos en haut à droite | **« vs »** entre les deux logos, sur la photo. Nulle part ailleurs (plan 42) |
| Fiche de match | Cinq onglets à faire glisser | **Trois vues** : Infos, Équipes, Stats |
| Score | « 58 à 41 », « 58 – 41 » | **« 58 : 41 »**, perdant en gris, le club qui reçoit à gauche |
| État d'un match, d'un poste | Étiquettes colorées | **Un point et un mot** |
| Classement des tables | Liste ; première place en grand ; podium en aluminium (« ça fait cheap ») ; podium en verre clair (« pas assez fancy ») ; verre avec un ballon derrière (« on ne voit pas bien le podium ») | **Podium en verre teinté** or, argent, cuivre, sur fond calme (§4) |
| Photo | Partout, ou nulle part | **Une seule**, le panier, sur le prochain match de l'accueil |
| Logo animé | Lecture en boucle | Une fois, à l'ouverture |
| Choisir son club | Bandeau orange, boutons orange | Logo BM, une carte, chaque club à **sa** couleur |
| Personnes suivies, dans le profil | Deux listes avec les mêmes noms (application) | **Une seule** : « Affiché » sur la personne ouverte, « Afficher » pour changer |
| « Ne plus suivre » | En un clic, sans question (site) | **Confirmé, avec le nom**, bouton noir. Seule la suppression du compte est rouge |
| Connexion commune | Moitié d'écran décorée d'une feuille de marque | Une carte au centre, rien d'autre |
| Code reçu par email | Un champ | **Six cases**, mais un seul champ dessous : coller et remplir automatiquement marchent |
| Compte à rebours | Avec les secondes | **Sans** : « 2 j 20 h 14 min » |

## 3. Les briques communes

| Brique | Site | Application | Mesures |
|---|---|---|---|
| Liste jour par jour | `DayList`, `groupByDay` (`src/features/days/`) | Même nom de rôle, à garder identique | Une carte ; jour en 13 px gris 600 ; un filet entre deux jours, un autre entre deux lignes, en retrait |
| Heure d'une ligne | `TimeMark` | idem | Colonne de 48 ; début 17 px 600, fin 13 px gris dessous ; barrée si annulé ou reporté |
| Une ligne du planning | `HomePlanning`, `useAnswer` | idem | Heure, titre en 600, une phrase en 14 gris. Réponses : colonne de 312 à droite si la carte dépasse 672, dessous sinon |
| Réponses | `ChoiceButtons` | idem | Boutons ronds de 44 de haut, gris. Choisi : plein vert, rouge ou ambre, texte blanc. « Je confirme » noir tant que rien n'est répondu |
| Filtre à un seul choix | `FilterBar` + `FilterOptions` | même panneau | Une ligne de 52 par choix, son nombre à droite, rond noir coché |
| Ligne de match | `TimelineRow` | `MatchRow` | Voir `REGLES_UI.md` §1 |
| Personne | Rond, nom en 15 px 600, détail en 13 px gris, puis › | idem | Ligne de 64 au moins |
| Titre d'un bloc | `SectionHeader`, au-dessus de la carte | idem | 22 px 600 ; ce qui va avec est à droite, en gris |
| Espace | Entre deux blocs 36, entre un titre et sa carte 12 | idem | Page des familles : 1 120 au plus |

« Aujourd'hui » et « Demain » remplacent la date, à l'heure du club.

## 4. Le podium des tables

Trois marches ; la couleur et la hauteur suivent le **rang**, pas la place dans la liste : deux personnes à égalité en tête ont toutes deux une marche dorée. Moins de trois personnes : les marches présentes, centrées.

Unité `u` : largeur du cadre ÷ 358. Le tout grandit et rétrécit ensemble ; le texte ne descend pas sous 12 px.

| | 1re (au centre) | 2e (à gauche) | 3e (à droite) |
|---|---|---|---|
| Marche, largeur × hauteur | 110 × 272 | 104 × 192 | 104 × 166 |
| Coins | 32 | 32 | 32 |
| Verre, de haut en bas | `255 226 150` 72 %, `244 186 74` 80 %, `226 156 38` 90 % | `238 242 248` 80 %, `192 203 219` 82 %, `160 173 194` 90 % | `250 216 191` 78 %, `228 162 122` 80 %, `206 132 88` 88 % |
| Couleur renvoyée au sol | `217 150 42` | `143 156 176` | `189 113 66` |
| Portrait | 108 | 74 | 74 |
| Médaille | 34, `158 100 4` | 27, `104 116 136` | 27, `163 88 42` |
| Nombre de tables | 82 px | 50 px | 50 px |
| Départ de l'animation | 0,44 s | 0,2 s | 0 s |

- **Fond** : blanc vers gris perle (`#FFF`, `#F3F3F7`, `#E6E6ED`, `#F1F1F6`), deux rais de lumière très pâles. **Aucun motif, aucune image** : c'est le podium qu'on regarde.
- **Verre** : filet blanc de 1,5, lueur blanche intérieure, reflet en haut à gauche, éclat en bas. Le numéro est blanc sur la médaille, assombrie pour rester lisible.
- **Texte** : `#2A1D08`. « Camille E. », nombre, « tables ». Le nom entier est lu par les lecteurs d'écran.
- **Ouverture, une fois** : les marches montent 3, 2, 1 (0,9 s, léger rebond), le portrait se pose 0,45 s après sa marche, la médaille 0,25 s plus tard. Rien si l'appareil réduit les animations.
- **Site** : dessiné sans filtre ni flou, donc pareil dans Safari. **Application** : le verre d'Apple là où l'iPhone le propose, la même marche dessinée ailleurs.
- Sous le titre : « 38 tables tenues cette saison. Merci à toutes et tous ». Puis la liste à partir de la 4e place : rang, portrait, nom, « Marqueur 3 fois, chronométreur 1 fois, 1 à venir », nombre. Sur ordinateur, le podium (416) à gauche, la liste à droite.
- Personne sans compte : noms abrégés, aucune ligne ne s'ouvre.

## 5. Les écrans des familles

### Accueil
Validé le 02/01/2027 ([plan 42](../design-plans/42-accueil-plus-court.md)) : une chose n'est écrite qu'une fois. Dans l'ordre, sur téléphone :
1. « Ta semaine au club » ; une pastille par personne suivie (prénom, rôle, nombre à faire sur la couleur du club), puis « Ajouter un enfant ». Une seule personne : son nom et ses équipes, sans pastille.
2. **Prochain match**, une carte. Photo du panier, toujours à la même échelle : **le ballon reste visible**, des noms longs allongent la carte vers le bas, « Dans 2 j 20 h 14 min » en haut à gauche ; en bas, l'image s'assombrit et le texte s'y pose, **sans cadre** (la plaque de verre a été refusée le 02/01 : « double cadre », elle cachait la photo) : date, **les deux logos (56) au-dessus des noms, celui qui reçoit à gauche, « vs » au milieu**, le gymnase sans son adresse et le côté. Adresse, journée et division sont sur la fiche. « Seniors M 2 », pas « Seniors M 2 (M) ». Nom sur deux lignes au plus. Dessous, dans la même carte, **ce que ce match attend de la personne** : convocation, disponibilité, maillots, « Tu es marqueur », ou les chiffres du coach et l'action du moment. Rien à dire : la photo seule. Ce match n'est plus dans la liste.
3. **La saison**, une carte : une ligne par équipe (bilan, cinq derniers, le plus récent à droite) vers ses résultats, puis « Tables de marque » (nombre tenu, rang). Pas de match joué, ou panne : pas de ligne.
4. « Administration du club » (qui a accès à l'espace club) et « Ma checklist », repliée : « 2 à faire cette semaine, 1 en retard ».
5. **Mon planning**, avec le nombre de réponses attendues : agenda, réponses et postes de table en **une seule liste**, jour par jour. Sans réponse : les boutons. Répondu : la réponse en couleur et en mots, « Modifier » à droite, à la même place. Le gymnase est toujours écrit. Coach : une phrase et **un seul bouton** (Demander, Préparer, Mettre à jour, Relancer, Compléter, Choisir, Suivre) ; le reste est sur la fiche du match, table comprise. Un seul bouton noir par jour.
6. Sondages (une ligne chacun), derniers matchs, raccourcis.

Un bouton à droite remplace le › : la ligne s'ouvre quand même. Sur ordinateur : 5 et 6 à gauche ; 2, 3, 4 et les raccourcis dans la colonne de 340 à droite.

« % de victoires » et « Plus large victoire » sont sur la page Résultats de l'équipe et sur la page de l'équipe.

### Fiche joueur
Portrait rond, prénom en gris, nom en grand, équipes jouées puis « coach U9 M ». Quatre chiffres sur une ligne (matchs, points, par match, tables), tirs et temps de jeu dessous. Meilleur match, prochain match, derniers matchs (score, issue en mots, numéro, capitaine, points, minutes), tables. Sur ordinateur, le portrait reste à gauche. Une valeur absente est un tiret.

### Résultats
Un seul filtre : une équipe, ou « Coupes ». Sans filtre : bilan du club, puis une ligne par équipe. Une équipe : son rang en grand et son bilan, **le classement, puis les résultats, l'un sous l'autre**, dans une seule colonne. La ligne du club est sur fond gris, en gras.

### Équipe
Nom, « 9 joueurs, 1 coach », « Ajouter à mon agenda ». Trois vues : Vue d'ensemble, Planning, Effectif.
- Vue d'ensemble : prochain match et prochain entraînement (côte à côte sur ordinateur, toujours présents tous les deux), bilan, sondages (coach), encadrement.
- Effectif : **Encadrement**, puis **Joueurs**. « Joignable » et l'assiduité seulement pour qui gère l'équipe.

### Planning
Tout, Matchs, Entraînements ; semaine avec flèches ; une carte, jour par jour. Un match s'ouvre ; une séance seulement pour qui la gère.

### Tables de marque
La même page dans les deux espaces ([plan 42](../design-plans/42-accueil-plus-court.md)) :
1. **Le podium de la saison**, version basse du §4 (marches 124, 98 et 84 ; portraits 68, 54 et 50, prénom seul), posé sur la carte ; « Classement » ouvre la page entière. Dessous : « 4 tables, 4e du club » (« en tête du club » pour qui est premier) et « À 2 tables du podium » (ou « Sur le podium ») ; pour la gestion, le total de la saison et le nombre de personnes. Aucune table tenue : une phrase, sans marches.
2. **« Ta prochaine table »** avec sa date dans une case de 54, puis « et 2 autres ».
3. Vues « Tous », « À pourvoir » (« Postes libres » pour un joueur), « Conflits » ; le filtre des équipes est un **bouton rond** à côté : une pastille s'il est posé, et son nom dessous avec une croix. Puis **une semaine à la fois** : sous les dates, ce qui manque ; la flèche › saute à la prochaine semaine qui a un match parmi les six lues, toucher les dates les liste. Sans choix, la première semaine qui a un match.
4. **Un match, une carte, quatre postes de front** : visage de 50 et prénom ; le sien en noir, « Toi » ; libre, un rond en pointillé « + ». Un conflit : un filet rouge, et sa raison dessous. Arbitre déjà désigné : ✓ « FFBB ». Pour qui désigne, l'équipe de la personne sous son poste. Complet, et la personne n'y est pas : une ligne avec les quatre visages, un toucher l'ouvre. Carte large : l'affiche à gauche, les postes à droite.
5. « Accès » en bas pour l'administrateur.

**Joueur ou parent** : « + » ouvre « Tenir la marque ? » : pour qui dans la famille, ce que la personne tient déjà cette semaine-là, « Je m'en occupe », « Plus tard ». Son équipe joue à ce moment : averti, puis « Me positionner quand même » ou « Choisir Adam quand même ». Toucher son poste : se retirer, avec confirmation.

**Qui désigne** : toucher une case ouvre **« Qui chronomètre ? »** : on choisit une personne (Recommandés, Peut-être disponibles, Pas disponibles, chacune avec sa raison), puis « Choisir Noa » ; on y retire aussi la personne. Celui de l'arbitre porte « Pas besoin d'arbitre ». Quelqu'un dont l'équipe joue au même moment : une question avant. Déjà pris ailleurs : pas de rond.

Essayé sur ordinateur : deux colonnes de cartes. Un nombre impair laissait un vide : une colonne, postes à droite.

### Sondage
Titre, question, détails, date limite à la couleur du club. « Je réponds pour » si l'on suit plusieurs personnes. Les choix dans une carte, bouton noir « Envoyer la réponse pour Lina ». Qui voit quoi est écrit dessous.

### Choisir son club (application)
Logo BM (76), « Choisis ton club », une phrase, la recherche au-delà de sept clubs, puis une carte : blason de 46 à la couleur du club, nom, ›. Dessous : « Matchs et résultats ouverts à tous. Pour ton espace, retrouve ton nom et crée ton compte. »

### Entraînements (coachs)
Trois vues, une équipe à la fois. « + » ajoute un créneau.
- **À venir** : une carte pour le prochain rendez-vous (séance ou match), avec quatre chiffres (trois pour une convocation), les visages de ceux qui viennent, les prénoms de ceux qui manquent, « Relancer les 4 » en noir et « Ouvrir ». Séance commencée : « Faire l'appel » à la place. Les flèches montrent les suivants, sans boucler. Dessous, les autres séances jour par jour.
- **Passés** : assiduité (cinq séances, ou toutes ; les plus absents d'abord, comptés sur les séances montrées ; ✓ noir, R ambre, A rouge, ? vide), puis les séances, « À relever » en ambre. Côte à côte sur ordinateur.
- **Créneaux** : « Modifier » et « Arrêter » en toutes lettres ; « Annuler une période ». « Arrêter le créneau » est rouge dans sa confirmation : on ne le rétablit pas.

### Séance et appel
La séance est une **page**, plus un panneau : le retour du navigateur ramène à la liste, au même endroit. Avant : quatre chiffres, la relance, puis les réponses, **sans réponse en premier**. Dès le début, elle devient « L'appel » : une ligne par joueur, « Avait dit présent·e », un sélecteur gris (mot ambre pour Retard, rouge pour Absent·e), et « Valider les présences » toujours visible avec le total. Dans l'espace du club, l'en-tête et les onglets laissent aussi la place à la séance. « Annuler la séance » est noir, pas rouge : elle peut être rétablie.

### Préparer le match (coachs)
Sur la fiche, trois étapes dans une carte : Disponibilités, Convocation, Maillots. Faite : ✓ sur noir ; sinon son numéro. **Un seul bouton noir, celui de l'étape à faire** : demander, préparer ou continuer, relancer, choisir qui lave. « Le match a changé d'heure : 16:30 au lieu de 15:00 » passe avant tout, avec « Mettre à jour la convocation ». Convoqués : en attente, puis refus, puis confirmés.

### Convocation
Une **page**, plus un panneau. Téléphone : « Qui joue ? », « Le rendez-vous », « Tout est bon ? », trois traits en haut, le bouton flotte avec le nombre de joueurs choisis. Ordinateur : joueurs à gauche, rendez-vous et aperçu à droite. Le rendez-vous dit combien de temps avant le match. **Le brouillon s'enregistre tout seul** ; on ne peut envoyer que ce que montre l'aperçu. Juste avant l'envoi, ce qui est à l'écran est réécrit : c'est toujours cela qui part. Salle changée : un rendez-vous à l'ancienne salle suit la nouvelle, et c'est dit. Un convoqué sorti de l'équipe reste visible. Un rendez-vous après le début du match bloque l'envoi. Après l'envoi, retour à la fiche, qui le dit.

### Relancer
**Toujours le même panneau**, pour un match, une séance ou un sondage : « Relancer 2 familles », les prénoms, un message facultatif, « Relance 1 sur 3 », « Envoyer la relance », puis copier ou partager. Chez les seniors et en loisir, « joueurs » à la place de « familles », partout : ils répondent eux-mêmes. Bloquée, la ligne dit pourquoi et garde « Copier le message ». Pour un sondage relancé en entier, on ne connaît que le nombre : « Relancer 9 personnes », sans prénoms ni texte à copier ; quelques personnes cochées, elles, sont nommées. Entraînements, sur ordinateur : « Relancer » et « Rétablir » dans la ligne.

### Maillots
On choisit, puis on valide. Suggérés d'abord ; les autres en un appui. « Personne pour l'instant » retire.

### Sondages
**Liste** : « En cours » et « Terminés » (moins de 30 jours), filtre d'équipe, « + ». Une carte par sondage : titre et état, question, équipes, barre noire, « 8 réponses sur 11 », fin. La fin la plus proche d'abord. **Fin** : « Jusqu'à 19:00 » le jour même, « Jusqu'à demain, 19:00 », « Jusqu'à dimanche, 19:00 » dans les six jours, puis la date.

**Résultats** : trois chiffres et « Relancer », puis les barres (« 8 voix, 57 % ») et l'interrupteur qui les montre aux joueurs. « Qui a répondu quoi » et « Relances » s'ouvrent sur place au téléphone, restent ouverts à droite sur ordinateur ; dans l'application, ce sont des panneaux (›). « Clore » et « Supprimer » en bas, au même endroit partout (la maquette les mettait en haut sur ordinateur).

**Créer** : on écrit, puis « Voir l'aperçu », puis « Envoyer le sondage » ; côte à côte sur ordinateur. Pas de fenêtre en plus : la phrase au-dessus du bouton dit qui le reçoit, et qu'on ne pourra plus le modifier. Quitter un formulaire commencé demande.

### Dérogations
**Liste** : « En cours » et « Archives », filtre par état, « + ». **« On attend ta réponse »** d'abord. Une ligne : le match, l'ancienne date barrée → la nouvelle, la salle, le dernier message.

**L'état se lit selon la personne** (il dit qui doit agir, à la couleur du club si c'est elle) :

| | Coach | Coordinateur |
|---|---|---|
| Demande partie | Envoyée | **À traiter** |
| Prise en charge | En cours | En cours |
| Autre créneau demandé | **À revoir** | Chez le coach |
| Fini | Traitée, Annulée | Traitée, Annulée |

Qui fait les deux voit sa propre demande à revoir comme un coach.

**Demander** : « Quel match ? », « Quel créneau ? », « Tout est bon ? » (quatre étapes avant). La grille horaire hachurée est remplacée par **une liste d'heures** : « Libre jusqu'à 13:00 » avec un rond, le match qui occupe la salle, ou la raison écrite (« Trop court avant le match de 9:00 »). Heures pleines d'abord, plus la première heure libre après un match ; « Voir les demi-heures » montre le reste. Une autre demande sur le même créneau se voit en ambre, sans l'interdire. S'ouvre sur le jour du match, ou sur le premier week-end s'il n'est pas proposé. Un gymnase à la fois sur téléphone, côte à côte sur ordinateur, l'envoi à droite.

**Conversation** : « Aujourd'hui » barré → « Demandé » (« Au départ » si le calendrier officiel a changé entre-temps), chacun avec sa salle ; mes messages en noir à droite, « Proposer un autre créneau » en noir seulement quand c'est au coach.

### Accueil du club (espace du club, vouvoiement)
Le jour en titre ; dessous, « 8 matchs ce week-end, dont 6 à domicile. 74 d'ici la fin de saison » (« cette semaine » s'il y a un match en semaine). Puis :
1. **Prochain match** en photo, la même carte que chez les familles, avec « Prochain match » écrit dessus. Jamais un match reporté, annulé ou forfait.
2. **À traiter** : une ligne par sujet, jamais à zéro. Ordre : dérogations FBI, anomalies, demandes d'accès, feuilles à vérifier, feuilles à récupérer, postes de table, services. Chacun n'y voit que ce que son rôle ouvre ; rien à faire : « Tout est à jour, rien ne vous attend. »
3. Ce week-end, jour par jour ; demandes de dérogation (celles qui attendent la personne d'abord) ; derniers résultats, avec « 12 victoires sur 20 matchs ».

« Accès rapides » est retiré : il répétait le menu. Un bloc qui ne se lit pas le dit, les autres restent.

### Suivi (administration)
Trois pages sœurs, chacune avec son nombre : **Anomalies**, **Dérogations FBI** (« Dérogations » dans le sélecteur), **Feuilles**.

**Anomalies** : vues « À traiter » et « Retirées ». Une carte par problème, une ligne par match, « Appeler Alix » dessous (le numéro se lit sur ordinateur). « Retirer » en gris, sans question : cela se défait. Les feuilles à vérifier sont une ligne qui mène à Feuilles.

**Dérogations FBI** : « En cours » et « Archives », un filtre, « Vérifier ». « On attend votre réponse » : ancienne date barrée → nouvelle, motif, match déjà prévu en ambre, **« Accepter » en noir, « Refuser » en gris** (ni vert ni rouge), « Tous les détails » replié. Le reste tient sur une ligne qui s'ouvre. Une fenêtre commune avant tout envoi, avec le match et la nouvelle date : « Accepter et envoyer à la FFBB », « Refuser et envoyer à la FFBB » (motif obligatoire).

**Feuilles** : « À récupérer » (dépôt de plusieurs ZIP en noir, puis semaine par semaine), « À vérifier » (« Ce qui ne va pas », « Ouvrir et vérifier » en noir, « Publier quand même » et « Relancer » en gris), « Toutes » (un filtre par état, une ligne par match qui s'ouvre). « Publier quand même » n'apparaît que si la feuille a été lue.

### Joueurs (espace du club)
Deux lignes qui attendent (« 6 demandes à traiter », « Licences FBI »), la recherche, un filtre (Tout le monde, Pas connectés, Sans email, Sans équipe, Coachs, Plus dans FBI), « + » en noir. Une carte par équipe, la première ouverte : effectif, coachs, « 2 pas connecté·es ».

**Une ligne par personne** : prénom et nom, puis licence, catégorie, autres équipes et rôles en gris. Son état en ambre **seulement s'il manque quelque chose**. Sur ordinateur, on change l'équipe sur la ligne ou en glissant ; sur téléphone, dans la fiche. Plus de corbeille ni de « Rôles » dans la liste : la fiche est à un appui.

### Fiche d'une personne (espace du club)
Portrait, nom, équipes et licence. Trois lignes : **Équipes et rôles**, **Coordonnées**, **Accès à son espace**, chacune ouvre son panneau avec un seul « Enregistrer ». Les équipes se choisissent en tuiles (« principale », « aussi »). La saison en trois chiffres, puis les matchs à déplier, avec leurs dix chiffres. « Supprimer Lina Exemple » tout en bas.

### Accès : « Qui a son espace ? »
« 168 personnes sur 214 ». Trois vues : **Demandes** (demandes d'accès, rattachements : « Accepter », « Refuser », ce qui est douteux en ambre), **À inviter** (anciens liens d'abord), **Avec un compte** (retirer un compte d'une personne, ou du club). Le lien d'inscription en bas. Un correspondant du club ne voit que les rattachements. Un rattachement déjà actif se « retire », il ne se « refuse » pas.

### Réglages du club
Quatre pages sœurs : Club, Équipes, Gymnases, Connexions.
- **Club** : le blason et le nom, puis des lignes (nom et fuseau, logo et couleur, pause des rappels). Une ligne ouvre son panneau, avec un seul « Enregistrer » ; quitter un changement demande. « Personnes » : rôles et accès, avec leurs nombres.
- **Équipes** : une ligne chacune, « À compléter » en ambre seulement s'il manque la catégorie ; les désactivées dans leur vue. « Modifier l'équipe » est aussi sur la page de l'équipe.
- **Gymnases** : vues « Fermetures » et « Gymnases ». On dit « fermeture », plus « indisponibilité ». Rouge : « 2 à déplacer » ; vert : « Rien à déplacer ».
- **Connexions** : « Tout se met à jour seul ». Cinq lignes, un point et un mot : « En marche », « À vérifier » (avec quoi faire), « En pause », « Sans nouvelles », « En erreur », « Pas connecté », « Désactivé ». Trois dernières mises à jour, puis toutes ; le texte technique dans le détail.
- **FBI** : ce qui tourne, « Lancer maintenant » (une phrase par action, un bouton gris), les identifiants en une ligne.

### Tâches des coachs
« Semaine » et « Historique », filtre par coach, « + ». Sous les dates : « 11 faites sur 22 ». Une ligne par tâche : qui, à quel rythme, une barre **noire**, « 3 sur 11, il manque 8 coachs » (un ou deux qui manquent sont nommés). Toucher la tâche : qui l'a faite et quand, puis Modifier, Historique, Supprimer.

### Réservation de salle
La feuille et le PDF ne changent pas. Au-dessus : « À domicile » ou « Tous », et un mois à la fois avec les flèches. Un match annulé ou reporté reste barré sur la feuille, sans être compté.

### Entrer dans son espace
**Un titre par étape**, porté par l'écran ; la carte ne le répète pas.

| Étape | Titre | Ce que contient la carte |
|---|---|---|
| Chercher | Celui de la page demandée (« Ton espace licencié », « Tables de marque »…) | Prénom et nom, « Rechercher », puis « C'est moi » ou « Ce n'est aucun de ces noms » |
| Compte | « Crée ton compte », « Connecte-toi » | La personne choisie et « Changer », les deux choix, email, mot de passe avec « Afficher » en toutes lettres |
| Code | « Regarde tes emails » | Six cases de 60 de haut, « Changer d'adresse », « Renvoyer le code » |
| Mot de passe | « Mot de passe oublié », puis « Regarde tes emails » | On ne dit jamais si le compte existe |
| Introuvable | « Prévenir le club » | Nom, email, message facultatif |
| Fini | « Demande envoyée », « Le club doit valider » | Ce qui se passe maintenant, et « Voir les matchs du club » : personne ne reste bloqué |

Les trois étapes numérotées restent à gauche sur ordinateur (dès la deuxième : celle en cours en noir, les précédentes cochées) ; sur téléphone, seulement à la recherche. « Déjà un compte ? » est dans sa propre carte. Champs : fond gris, 54 de haut, sans filet, sur carte blanche.

### Profil
Rond, nom, email. Les rôles vont avec la fiche affichée, pas avec le compte. Puis : **Licenciés suivis** (état ou « Afficher », deux boutons gris, « Ajouter un licencié » en noir), club(s), notifications (application), **Connexion** (cet appareil, tous mes appareils), **Compte** (supprimer). Sur ordinateur, l'identité reste à gauche et chaque action est à droite de sa ligne. Un échec s'écrit dans le bloc de l'action.

« En attente du club » en ambre : cette personne ne s'affiche pas et n'invite personne. L'espace club n'est proposé qu'à qui y a droit.

### Connexion commune (`/login`) et liens reçus par email
Logo en haut à gauche, titre centré, une carte. Vouvoiement sur `/login`, qui sert aussi aux dirigeants.

### Sondages du club (espace du club)
**Liste** : « En cours », « Brouillons » (seulement s'il y en a), « Terminés » ; filtre « du club » ou « des équipes » ; « + ». La même carte que chez les coachs, avec en plus à qui le sondage est envoyé. Un brouillon dit « Pas encore envoyé ».

**Écrire** : trois étapes sur téléphone (le sondage, « Pour qui ? », « Tout est bon ? »), côte à côte sur ordinateur. « Pour qui ? » : tout le club, catégories et encadrement (Staff, Coachs), ou équipes ; trois chiffres dessous (personnes, joignables, sans compte). On n'envoie que si l'écran a pu dire à combien de personnes. Pas de fenêtre en plus. L'aperçu tutoie : c'est ce que voit la personne.

**Un sondage** : chiffres et relance, résultats, « Qui a répondu quoi » (un menu, une recherche, des cases pour relancer quelques personnes), relances, actions (exporter, clore ou rouvrir, supprimer), puis le détail par catégorie. Sur téléphone, le nom et les chiffres d'une catégorie sont sur une ligne, sa barre dessous, toute la largeur.

### Plateforme
« Clubs » et « Maintenance ». Une ligne par club : ce qui est connecté en mots, code, état. Les totaux du haut (FFBB, FBI, e-Marque) ont disparu au profit de « 4 clubs, 3 actifs ». L'adresse de la page publique se lit sur la fiche du club et à l'ajout. Maintenance : une carte par action, rouge pour celles qui suppriment.

### Le ton
L'espace du club et la plateforme vouvoient, les familles et les coachs sont tutoyés dans l'espace public. Un écran partagé suit l'endroit où il s'ouvre. Ce qui s'adresse aux familles (aperçu d'une notification, d'un sondage) tutoie toujours, même montré à un administrateur.

## 6. Écarts assumés, et ce qui reste

| Sujet | Où on en est |
|---|---|
| Résultats | Le premier plan prévoyait deux vues ; la maquette validée ensuite les met l'une sous l'autre. C'est la maquette qui est codée |
| Checklist du coach sur téléphone | Avant « À faire » (la maquette la met après) : l'ordre de lecture reste celui du clavier et des lecteurs d'écran |
| Équipe de chaque personne, dans le profil du site | L'API ne donne pas son nom : la ligne montre seulement la personne |
| Séance d'entraînement côté famille | Page de l'application ; sur le site, on répond depuis « À faire » |
| Application, différences voulues | Sondages de l'équipe tout en bas de la page (demande du club du 27/12) ; une séance s'ouvre pour tout le monde (elle a sa page) ; choix d'itinéraire et d'agenda par le menu du téléphone ; petits textes en 14 et titres de bloc en 23 |
| « Refusé par le club » dans le profil | L'API ne renvoie pas les demandes refusées : la ligne disparaît sans explication. À ajouter à l'API |
| Couleur de chaque club dans « Choisis ton club » | La liste publique de l'API ne la donne pas : orange pâle pour tous, sauf un club déjà ouvert sur le téléphone. À ajouter à l'API |
| Profil de l'application | Le nom affiché est celui de la personne ouverte, l'email dit « Connecté avec » ; la suppression garde sa page détaillée (ce qui est effacé, ce qui reste) |
| Application, à rapprocher à l'étape 3 | Bloc d'un match du coach (trois lignes), « Nouveau sondage » en haut de l'accueil, épingle devant le lieu |
| **Animations de chargement** | **Le reflet**, choisi le 01/01/2027 parmi cinq ([plan 41](../design-plans/41-animations-de-chargement.md)) : logo gris traversé par une ombre, après 0,5 seconde. Écartés : lignes orange, ballon qui rebondit, pastille avec texte (« plus sobre et classe »), filet en haut, ballon en trait fin |
| Boutons « Agenda » et « Partager » sur la fiche de match | Dessinés, jamais demandés : à proposer |
| Feuilles à récupérer | Les équipes y gardent leur nom FFBB (« Basket Club 1 – Cercle du Pont ») : c'est celui qu'on cherche dans FBI |
| « Responsable des tables » parmi les rôles d'une personne | Sur la maquette, pas à l'écran : dans l'API c'est un rôle de compte de l'espace du club, pas de la fiche. À décider avec l'API |
| Date et résultat de chaque action FBI | Sur la maquette, pas à l'écran : l'API ne les donne pas. Chaque ligne dit ce que fait l'action. « Licences » mène à Joueurs, où se trouve le bouton |
| Ordinateur du club, sur la page FBI | Montré seulement quand il n'est pas « En marche » ; toujours dans Connexions |
| Recherche et filtre des joueurs | Gardés dans l'onglet, pas dans l'adresse : on les retrouve en revenant d'une fiche |
| Classement et Accès, sur les Tables | « Classement » sur le podium, « Accès » en bas (plan 42) |
| Séance d'une famille, dans « Mon planning » du site | La maquette du plan 42 montre un › : le site n'a pas de page de séance pour une famille, la ligne ne s'ouvre pas |
| « Lina est convoquée » | Écrit « Lina a une convocation » : on n'accorde jamais à une personne |
| Adresse de la salle dans les listes | L'API ne l'envoie pas |

### Relancer quelques personnes, réserver une salle (plan 39, 01/01/2027)
- « Relancer » relance tous ceux qui n'ont pas répondu. Pour quelques-uns : des cases dans « Qui a répondu quoi », puis « Relancer 3 personnes » ; le panneau les nomme et dit que la relance compte pour tout le sondage.
- **Réserver une salle est le travail du coordinateur** : il ouvre le planning et le PDF sans compte administrateur. L'administrateur garde l'accès ; un coach ou une famille ne voit rien.
- Application : « Partager le PDF », créé sur le téléphone. Site : « Exporter en PDF », par l'impression du navigateur.

### Ce qui sort du site : emails, images, stores (plan 40, 01/01/2027)
- **Images de partage** : fond clair, le club qui reçoit à gauche, le perdant en gris, victoire en noir. Sans blason, notre club garde la marque BM (demande du 27/12) et un adversaire ses initiales. Le fond nuit est abandonné.
- **Emails** : blason et nom du club, carte blanche, bouton noir ; la couleur du club n'y est plus. Le code est en grand, sans bouton. « Tu » aux familles et aux coachs, « vous » à l'administration.
- **Stores** : jamais « l'app officielle » ; c'est « l'application des clubs qui utilisent Ball Manager ».

## Tenir ce document à jour

Un choix fait par le club s'ajoute **dans la même PR** : ce qui a été montré, ce qui a été retenu, sa raison en quelques mots. Un écran refait ajoute ou corrige son paragraphe, des deux côtés s'il existe des deux côtés.
