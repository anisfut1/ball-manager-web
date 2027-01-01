# 38. Refaire l'application et le site avec la direction de la page d'accueil

Statut : **validé le 31/12/2026**. Étapes 1 et 2 codées (site et application), rien en ligne. **Tous les choix et leur raison : [`CHOIX.md`](../design-system/CHOIX.md).**
Maquettes : [`38-maquettes/`](38-maquettes/index.html), données fictives. **Règles d'interface, à respecter ensuite dans toute évolution : [`REGLES_UI.md`](../design-system/REGLES_UI.md).**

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
- **Toutes les listes** : un seul modèle de page et un seul bouton de filtre (ci-dessous).
- **Matchs, Résultats, Dérogations** : le titre est la page ouverte ; un sélecteur en verre montre les autres (proposition B, choisie à l'étape 2).
- **Compte à rebours** : sans les secondes.

## Un seul modèle de page

Demande du club : les pages doivent se ressembler pour que chacun s'y retrouve. Toutes les pages de liste ont **les mêmes lignes, dans le même ordre, à la même hauteur**, sur l'application comme sur le site.

| Ligne | Règle |
|---|---|
| 1. Titre | Le nom de la page, ou la section quand elle a des pages sœurs (Matchs, Résultats, Dérogations) |
| 2. Vue | Un sélecteur de deux ou trois choix. La recherche prend sa place quand la page en a une |
| 3. Filtre | **Toujours le même bouton, même avec deux équipes.** À sa droite, « + » si la personne peut ajouter |
| 4. Semaine | Flèches, dates, résumé. Toucher les dates ouvre la liste des semaines. Absente si la page n'a pas de dates |
| 5. Liste | Groupes par jour. Une ligne : heure, titre, détail, état, chevron |

| Page | Vue | Filtre | Semaine |
|---|---|---|---|
| Matchs | Journée, À venir, Passés | Équipes, lieu | Oui |
| Résultats | Classement, Résultats | Équipe | Non |
| Dérogations | En cours, Archives | État (avec « Conflits ») | Non |
| Planning | Tout, Matchs, Entraînements | Mes équipes | Oui |
| Entraînements | À venir, Passés, Créneaux | Équipe | Oui |
| Tables de marque | Tous, À pourvoir, Conflits (droits requis) | Équipes (nouveau) | Oui |
| Joueurs | Recherche | Pas connectés, sans email, sans équipe, coachs, plus dans FBI ; équipes | Non |
| Sondages, Suivi, Tâches coachs, accès publics | Même modèle, relevé et dessiné à leur étape | | |

**Le bouton de filtre** dit ce qui est choisi : « Toutes les équipes », puis « U13 F et U15 M », puis « 3 équipes » ; « U13 F, domicile » avec un lieu. Il devient noir avec une croix pour tout remettre.

**Le panneau** monte du bas sur téléphone, s'ouvre sous le bouton sur ordinateur. Toujours dans cet ordre : ce qui est propre à la page, « Mes équipes » (si la personne en a), « Jeunes », « Seniors et loisir », « Autres ». Les équipes sont en grille, rien ne glisse sur le côté.
- Sous chaque équipe, son nombre de matchs sur la période, dans Matchs. Une équipe sans match est pâle, mais sélectionnable.
- Plusieurs équipes à la fois (nouveau) dans Matchs, Planning, Tables et Joueurs ; un bouton « Voir 2 matchs » ferme. Une seule dans Résultats et Entraînements : la toucher suffit. Les adresses déjà partagées marchent toujours.

**Ce que cela déplace**
- Résultats : une seule colonne, le classement puis les résultats (maquette validée après ce plan, qui prévoyait deux vues).
- Entraînements : prochaines séances, séances passées et créneaux de la semaine deviennent trois vues. Le défilé « prochaine séance » du coach reste en tête de la première.
- Tables : une semaine à la fois, avec les flèches. La liste des semaines, sous les dates, garde pour chacune le nombre de postes à pourvoir.

**Pages qui ne sont pas des listes** : accueils, fiches (match, équipe, joueur), réglages et formulaires. Elles ont leur propre mise en page, avec les mêmes cartes, boutons et lignes ; les fiches ont toutes une ligne « Vue » à la même place.

À résoudre à l'étape 4 : la section Équipes du club a quatre pages sœurs (Équipes, Joueurs, Entraînements, Planning), trop larges pour le titre d'un petit téléphone.

## Rien ne disparaît

Mêmes écrans, mêmes adresses, mêmes droits, mêmes boutons, mêmes textes. Avant de coder chaque écran, sa liste de boutons et d'informations est relevée, puis cochée à la fin. Boutons FBI toujours affichés. Une maquette ne montre pas tout : ce qui n'y figure pas est **gardé**, et signalé dans la PR.

## Étapes

Le site d'abord dans une copie d'essai, pour ne jamais mélanger les deux styles en ligne.

| Étape | Contenu |
|---|---|
| 1 | Les bases : couleurs, texte, boutons, cartes, navigation, **modèle de page, bouton et panneau de filtre**, confirmation, message, états vides, erreurs, chargement (site et app). `AGENTS.md` des deux dépôts renvoie aux règles d'interface. Page pilote : Matchs |
| 2 | Familles : accueil, matchs, fiche de match, résultats, équipe, planning, tables, profil, connexion |
| 3 | Coachs : convocation, entraînements, présences, sondages, dérogations |
| 4 | Club et administration : tableau de bord, licenciés, tables, suivi, réglages, intégrations ; plateforme |
| 5 | Emails, images de partage, captures des stores |

### Étape 2 en détail : les familles

Statut : **validé le 31/12/2026, avec les onglets B**. Codé en trois lots : 1. onglets, Matchs, fiche de match ; 2. accueil, résultats (une seule colonne), équipe, planning, joueur, tables, sondage, entraînement ; 3. choix du club, connexion, profil. Déjà dessinés et validés : accueil, matchs, fiche de match (Informations), résultats, tables, équipe, planning, profil. Nouveaux écrans ci-dessous.

| Écran | Ce qui change | Maquette |
|---|---|---|
| Choix du club | Plus de bandeau orange. Logo BM, clubs à leur couleur, recherche si la liste est longue | `e1` |
| Retrouver son nom, créer son compte, code | Un seul titre, une carte, le nom choisi rappelé en haut. Six cases pour le code | `e2`, `e3`, `e4`, `w-connexion` |
| Séance d'entraînement | Une carte par personne à suivre, réponse visible d'un coup d'œil | `e5` |
| Réponse à un sondage | Choix dans une seule carte, bouton noir | `e6` |
| Fiche de match | **Trois vues au lieu de cinq onglets à faire glisser** : Infos, Équipes, Stats. Officiels et feuille e-Marque passent en bas d'Infos ; rien n'est retiré, les anciennes adresses ouvrent la bonne vue | `e9`, `e10`, `e11`, `w-fiche` |
| Fiche joueur | Plus de bloc nuit ; chiffres sur une ligne | `e7`, `w-joueur` |
| Classement des tables | **Choisi le 31/12/2026 : podium en verre teinté** or, argent, cuivre, sur fond calme, animé une fois. Essais et raisons : [`CHOIX.md`](../design-system/CHOIX.md) §2 et §4 | `lg`, `w-lg` (écartés : `ca`, `cb`, `cc`, `pa`, `pb`, `v1`, `v3`, `fx`) |
| Effectif de l'équipe | Encadrement, puis joueurs | `e12` |
| « À faire », sur ordinateur et téléphone | Voir ci-dessous | `w-afaire`, `e13` |

**Cartes sur ordinateur (retour du club du 31/12 : « un vide à droite »).** Une carte ne laisse jamais une moitié vide :
- une ligne remplit sa largeur : heure à gauche, texte au milieu, **réponses à droite** ;
- les choses à faire sont dans une seule carte, jour par jour, au lieu d'une carte chacune ;
- ce qui est court (checklist, prochain match) va dans une colonne étroite à droite ;
- **Matchs, Résultats, Planning, Tables : une seule colonne, une ligne par match sur toute la largeur** (heure, équipes, salle, compétition, état). Les deux colonnes côte à côte de l'étape 1 disparaissent : avec un seul match, la seconde restait vide (`w-avenir`, `w-journee`) ;
- la page ne dépasse pas 1 120 px de large, même sur un grand écran.

**Onglets Matchs, Résultats, Dérogations (retour du club du 31/12).** Le trait sous le mot disparaît. Deux propositions : A, les pages sont le titre (déjà codé à l'étape 1, `w-ongletsa`) ; B, un titre et un sélecteur en verre à droite (`w-ongletsb`). Écartés du lot 1, à redemander : « Agenda » et « Partager » sur la fiche (nouveaux boutons), adresse de la salle dans les lignes (l'API ne la donne pas dans la liste). **Choisi : B** (`onga`, `ongb` : les deux sur téléphone).

Partout : score « 58 : 41 », le club qui reçoit à gauche.

### Lot 3 : choix du club, connexion, profil

Statut : **validé et codé le 31/12/2026**. Le chemin principal (`e1` à `e4`, `w-connexion`, `profil`) était déjà validé ; les cas autour sont nouveaux.

| Écran | Ce qui change | Maquette |
|---|---|---|
| Choisir son club | Plus de bandeau orange ; chaque club à sa couleur | `e1` |
| Retrouver son nom, créer son compte, code | Un titre par étape, une carte ; six cases pour le code | `e2`, `e3`, `e4`, `w-connexion`, `w-c15` |
| Se connecter, mot de passe oublié, lien envoyé | Même carte. « Afficher » en toutes lettres dans le mot de passe | `c1`, `c2`, `c3` |
| Nom introuvable, prévenir le club, demande envoyée | Une piste, puis une issue. « Voir les matchs du club » : on ne reste pas bloqué | `c4`, `c5`, `c6` |
| En attente du club | Dit pourquoi, et ce qu'on peut faire en attendant | `c7` |
| Invitation reçue, connexion finie | Même écran que la création de compte ; rien n'est perdu | `c8`, `c9` |
| Profil | **Une seule liste de personnes** au lieu de deux (« Mon compte » et « Enfants et proches liés »). La personne affichée est cochée, « Afficher » change. Rôles sous le nom. Clubs, notifications et essai, déconnexion, aide, confidentialité, version gardés | `c10`, `w-c10` |
| Inviter un proche, ne plus suivre, supprimer son compte | Un panneau, avec le nom. Rouge seulement pour la suppression | `c11`, `c12`, `c13` |
| Connexion à tous les clubs (`/login`) | Une carte au centre. Le décor de droite (feuille de marque dessinée) disparaît | `w-c14` |

**À savoir.** « Ne plus suivre » n'avait aucune confirmation sur le site : elle en a une. Aucun texte de sécurité ni aucun droit ne change ; les étapes et l'API restent les mêmes. États déjà prévus et gardés : lien personnel expiré ou arrêté, compte sans fiche, site injoignable, notifications refusées par le téléphone, ancien lien à créer en compte.

### Étape 3 en détail : les coachs

Statut : **validé le 31/12/2026**, les trois lots sont codés. Déjà validés : accueil du coach (`coach`), modèle de la page (`f4`), nouveau créneau (`b7`). Relevé complet des écrans actuels fait sur le site et l'application : chaque bouton et chaque information a sa place ci-dessous.

| Écran | Aujourd'hui | Proposé | Maquette |
|---|---|---|---|
| Entraînements | Une longue page : défilé, créneaux, séances passées, puis prochaines séances tout en bas | Trois vues : À venir, Passés, Créneaux. La prochaine séance en tête ; ses flèches font défiler les suivantes et le match, comme aujourd'hui | `k1`, `k2`, `k3`, `w-k1` |
| Assiduité | Une carte du défilé, coupée sur téléphone | En tête de Passés, cinq séances ; le tableau entier s'ouvre au toucher | `k2` |
| Annuler une période | Bouton en bas de la page | Dans À venir et Créneaux | `k19` |
| Séance | Compteurs, puis tout l'effectif | Compteurs et relance ensemble, sans réponse en premier | `k4` |
| Appel | Trois boutons par joueur, vert et gris | Un sélecteur par joueur, « Valider » toujours visible | `k5`, `w-k5` |
| Fiche de match, côté coach | Trois blocs séparés | « Préparer le match » : trois étapes cochées, un seul bouton noir, celui de l'étape à faire | `k6` |
| Convocation | Site : 3 étapes dans un panneau. Application : 4 | **3 étapes partout** ; tout sur une page à l'ordinateur | `k8`, `k9`, `k10`, `w-k8` |
| Convocation envoyée | Alerte parmi le reste | « Le match a changé » passe en premier, avec son bouton | `k7` |
| Relancer | Envoi immédiat (match, séance), fenêtre (sondage) ou simple lien (défilé) | **Toujours le même panneau** : qui, message facultatif, « Envoyer la relance », copier pour WhatsApp | `k11` |
| Maillots | Toucher un nom attribue aussitôt | On choisit, puis on valide. « Personne pour l'instant » retire (l'API le permet, aucun bouton ne le faisait) | `k12` |
| Sondages | « En cours », puis « Terminés » dessous | Deux vues, « + » pour créer | `k13`, `k14`, `k15`, `w-k14` |
| Dérogations | « Nouvelle demande » sous le titre | Même modèle ; « On attend ta réponse » en premier | `k16`, `k17`, `k18`, `w-k17` |

**Gardé, même si la maquette ne le montre pas** : tri et photos des joueurs, conflits de deux matchs, blocages avant l'envoi, textes pour joueur majeur, numéro de mise à jour, limite et historique des relances, rang du lavage et « a vu l'information », précisions et visibilité d'un sondage, « Rouvrir », « En semaine », raison d'un créneau refusé, « Vérifier ce créneau », avertissement sans coordinateur, actions du coordinateur et boutons FBI (étape 4).

**Mots uniques** : Relancer ; Annuler la séance, Arrêter le créneau, Annuler la demande (jamais deux « Annuler » côte à côte : l'abandon se dit « Retour ») ; Créer un sondage ; Nouvelle demande ; Refus.

**Corrigé en même temps** (défauts trouvés pendant le relevé)
- Convocation du site : fermée puis rouverte, l'heure, le lieu et le message revenaient aux valeurs de départ.
- Application : « Arrêter » un créneau sans confirmation depuis un des deux écrans ; page qui charge sans fin pour qui n'a pas le droit ; maillots modifiables sur un match passé ; « Modifier » et « Annuler » sur une séance terminée ; gymnase tapé à la main au lieu d'être choisi ; dates et heures tapées.
- Site : pas de « Réessayer » sur Entraînements, Séance et Dérogations ; « Touchez » au milieu du tutoiement.

Trois lots : 1. entraînements, séance, appel ; 2. convocation, relance, maillots ; 3. sondages, dérogations. Aucun changement d'API ni de droit.

### Étape 4 en détail : le club, l'administration, la plateforme

Statut : **validé le 01/01/2027**, lot 1 fusionné dans la branche de refonte ; lot 2 (joueurs, fiche, accès, tables) fusionné aussi ; lot 3 (réglages, connexions, tâches, réservation) fusionné ; lot 4 (sondages du club, plateforme, ton et mots) codé, à relire. Relevé complet des écrans fait sur le site et l'application : chaque bouton et chaque information garde une place, sauf ce qui est listé dans « Retiré ou déplacé ».

**Les trois idées**
1. **L'accueil dit quoi faire** : une liste « À traiter », une ligne par sujet, qui ouvre la bonne page.
2. **Une chose à un seul endroit** : cinq pages « Suivi » deviennent trois ; tout ce qui se connecte (FFBB, FBI, ordinateur du club) est sur une page.
3. **Une page lue avant d'être remplie** : les réglages et la fiche d'une personne sont des lignes ; chaque ligne ouvre son panneau, avec un seul bouton « Enregistrer ».

| Écran | Aujourd'hui | Proposé | Maquette |
|---|---|---|---|
| Accueil du club | Prochain match, quatre chiffres, demandes, résultats, raccourcis | Prochain match, « À traiter », ce week-end, demandes de dérogation, derniers résultats | `a1`, `w-a1` |
| Menu d'administration (application) | Dans « Mes clubs » du profil, trois appuis | Une page : Suivi, Organisation, Réglages, avec ce qui attend. Ouverte aussi depuis l'accueil d'un administrateur | `a22` |
| Suivi | 5 onglets qui débordent, titre toujours « Suivi » | 3 pages : Anomalies, Dérogations FBI, Feuilles. Le titre est la page ouverte | `a2`, `a3`, `a5` |
| Anomalies | Deux badges par carte, « Retirées » repliées en bas | Vues « À traiter » et « Retirées » ; « Appeler Alix » ; les feuilles à vérifier renvoient à Feuilles | `a2` |
| Dérogations FBI | 2 rangées de filtres, vert et rouge pleins, confirmation dans la ligne | « En cours » et « Archives », un filtre (conflits, états FBI), « On attend votre réponse » d'abord, un bouton noir, détails repliés ; la fenêtre commune avant tout envoi à la FFBB | `a3`, `a4`, `w-a3` |
| Feuilles | « Feuilles à récupérer », « Stats » et une partie d'Anomalies | Une page : À récupérer, À vérifier, Toutes (filtre : en attente, sans feuille, publiées). « Publier quand même » et « Relancer » au même endroit | `a5`, `a6`, `w-a5` |
| Joueurs | Trois blocs de gestion, six pastilles, trois commandes par personne | Demandes, puis recherche, un filtre, « + ». Une ligne par personne ; son état seulement s'il manque quelque chose. Changer d'équipe reste dans la ligne et par glisser sur ordinateur | `a7`, `a8`, `w-a7` |
| Fiche d'une personne | Neuf champs au milieu de la page, tableau de dix colonnes | Trois lignes (équipes et rôles, coordonnées, accès), la saison, les matchs à déplier (les dix chiffres dedans) | `a9`, `a10` |
| Accès | « Accès publics », rangé sous Tables ; demandes à deux endroits | « Qui a son espace ? » : Demandes, À inviter, Avec un compte. Ouvert depuis Joueurs, Réglages et Tables | `a11` |
| Tables de marque | Toutes les semaines repliées, jusqu'à quatre boutons noirs | Une semaine à la fois, filtre par équipe ; on choisit une personne puis on valide | `a12`, `a13` |
| Réglages, Club | Trois formulaires et trois boutons noirs | Des lignes ; chaque réglage dans son panneau ; la pause demande confirmation | `a14`, `a15` |
| Connexions | « Synchronisation », « Intégrations » et « État des services » répètent la même chose | Une page : cinq services, dernières mises à jour. FBI : en cours depuis quand, les cinq actions, identifiants | `a16`, `a17`, `w-a14` |
| Gymnases | Fermetures et gymnases à la suite | Deux vues, « + », conflits à déplacer | `a18` |
| Équipes (réglages) | Liste et panneau | Même modèle : liste, « + », panneau ; lien depuis la page de l'équipe | modèle `a18` |
| Tâches des coachs | Une carte et trois icônes par tâche | Semaine et Historique, filtre par coach, avancement ; modifier et supprimer dans la tâche | `a19` |
| Sondages du club | Ancien modèle | Celui des coachs (étape 3) ; en plus : destinataires, brouillons, export CSV, filtre par catégorie, relance d'une sélection | `a20`, `k13` à `k15` |
| Réservation de salle | Dix mois qui glissent, mois orange | Même feuille et même PDF ; un mois à la fois avec les flèches, « À domicile » et « Tous » | sans maquette : seule la barre change |
| Plateforme | Liste, formulaire et maintenance sur une page | « Clubs » et « Maintenance », « + » pour créer ; mots simples, suppression avec confirmation rouge | `a21` |

**Retiré ou déplacé (à valider)**
- Accueil : « Accès rapides » (répète le menu) retiré ; les chiffres « Cette journée » et « À venir » passent dans la phrase sous la date ; « Résultats » et « Victoires », montrés à qui n'administre pas, restent pour eux.
- « Synchronisation » quitte Suivi pour « Connexions » ; les douze statuts e-Marque deviennent un filtre en quatre groupes dans « Toutes » (à vérifier, en attente, sans feuille, publiées) ; l'état exact reste sur la fiche du match ; le texte d'erreur technique reste, dans le détail d'une mise à jour.
- Plateforme : les totaux FFBB, FBI et e-Marque en haut de la page sont retirés (chaque ligne dit ce qui est connecté) ; sondages : le taux en pourcentage quitte la liste (la barre et « 20 réponses sur 21 » restent) et se lit sur le sondage.
- « Stats » devient « Feuilles, Toutes ». Les anciennes adresses continuent de marcher.

**Vouvoiement** dans tout l'espace du club et la plateforme. Les blocs partagés avec l'espace licencié reçoivent le ton en paramètre.

**Corrigé en même temps** (défauts du relevé, 21 sur le site et 19 dans l'application) : formulaire officiel prérempli avec l'ancien créneau ; nouvel envoi possible après « résultat incertain » ; profil qui remet l'ancienne équipe ; match annulé en « Prochain match » ou compté dans la réservation ; compteurs « À venir » et « Archives » faux ; saisie perdue au retour dans l'application ; une lecture ratée qui fait tomber toute la page ; « 2026-02-31 » accepté ; échecs affichés en vert.

**Choix validés avec les maquettes**
1. Dans l'application, déposer une feuille de match et importer le fichier Excel des licences : proposé par un lien vers le site (un téléphone n'a pas ces fichiers).
2. Dans l'application, un compte administrateur sans fiche « Admin » voit le nombre de dérogations mais pas la page. Proposé : lui ouvrir la page, l'API vérifiant le droit comme aujourd'hui.

**Quatre lots** : 1. accueil, menu, Suivi ; 2. joueurs, fiche, accès, tables ; 3. réglages, connexions, tâches, réservation ; 4. sondages du club, plateforme, ton et mots partout. Aucun changement d'API ni de droit prévu ; un manque se dit avant de coder.

### L'administration, page par page (étape 4)

Aucune n'est laissée dans l'ancien style. Les bases de l'étape 1 les habillent déjà ; chacune est ensuite reprise une par une.

| Site | Application | À faire en plus des bases |
|---|---|---|
| Suivi : Anomalies | Anomalies | Modèle de liste ; « Retirer » confirmé comme ailleurs |
| Suivi : Dérogations FBI | Dérogations FBI | Deux rangées de filtres à faire glisser : un seul bouton. « Accepter » et « Refuser » toujours affichés |
| Suivi : Synchronisation, Feuilles à récupérer, Stats | Synchronisation, Stats | Cinq onglets, trop larges pour un téléphone : même solution que la section Équipes |
| Tâches coachs | Tâches coachs | Modèle de liste, « + » à droite du filtre |
| Réglages : Club, Équipes, Gymnases, Intégrations, FBI | Réglages, Équipes, Gymnases, Intégrations | Formulaires selon les règles §6 ; l'aide « Couleur d'accent » à réécrire : la couleur n'habille plus les boutons |
| Joueurs, fiche, rôles, coachs d'une équipe, demandes à traiter, comptes rattachés | Joueurs, fiche | Six filtres : un seul bouton. Confirmations dans la ligne remplacées |
| Tables de marque : tableau, classement, accès publics | Tables, accès publics | Une semaine à la fois |
| Sondages : liste, création, résultats | Sondages | Modèle de liste, aperçu téléphone |
| Réservation salle (impression PDF comprise) | Réservation salle | Impression vérifiée sur papier A4 |
| Plateforme : clubs, un club, maintenance | (site seulement) | Même style, sans la couleur d'un club |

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

`MASTER.md` §1 et §2 (site) et `docs/DIRECTION_ARTISTIQUE.md` (app), réécrits à l'étape 1. `MASTER.md` garde l'apparence (couleurs, texte, logo) ; `REGLES_UI.md` dit les comportements.
