# Plan 40 : emails, images de partage, fiche des stores (étape 5 de la refonte)

Statut : **validé le 01/01/2027**, maquettes comprises. Lot B (images, hors ligne) codé dans la branche de refonte ; lot A (emails) sur une branche de l'API, gardée pour la mise en ligne ; lot C après l'essai. Dernière étape du [plan 38](38-refonte-app-et-site.md) avant la mise en ligne.

Maquettes (données fictives) : [emails](40-maquettes/emails.jpg), [images de partage](40-maquettes/partage.jpg). Les captures des stores sont montrées au club à part.

## 1. Les 12 emails (dépôt de l'API)

| Aujourd'hui | Proposé |
|---|---|
| Bandeau et bouton à la couleur du club, texte centré, nom du club en capitales | Blason et nom du club en haut, carte blanche, texte à gauche, bouton noir |
| Tout le monde est tutoyé | « Tu » pour les familles et les coachs, « vous » pour l'administrateur, le coordinateur et l'espace du club |
| Code à 6 chiffres perdu dans un paragraphe | En grand, seul dans son cadre. Le bouton « Ouvrir Ball Manager » et son lien disparaissent de cet email |
| Demande d'accès et dérogation en paragraphes | Des lignes : qui, quel match, prévu, demandé, message |
| Adresse du lien écrite en entier | « Le bouton ne marche pas ? Ouvrir le lien ». L'adresse reste entière dans la version texte |

Les 12 : invitation à créer son compte, code, compte déjà existant, création bloquée, mot de passe ; invitation et nouvel accès à l'espace du club ; nom introuvable, adresse à valider, rattachement à valider ; demande de dérogation, dérogations FBI.

Ce qui ne change pas : qui reçoit quoi et quand, la durée des liens, les précautions (aucune adresse de demandeur là où elle est masquée aujourd'hui, réponse directe à la personne), la version texte. Si l'API ne connaît pas l'ancien horaire d'un match, la ligne n'apparaît pas.

**En même temps, dans l'API** : ses messages prennent les mots de la refonte (« Connexions », « mise à jour », « ordinateur du club »), et le coach qui relance un sondage d'équipe n'est plus compté parmi les personnes à relancer.

## 2. Images de partage et page hors ligne (site)

Quatre images, montrées par WhatsApp quand on partage un lien : résultat, match à venir, équipe, club. Fond clair, police Inter, blasons ronds, perdant en gris, victoires en noir. « Propulsé par » devient « Ball Manager ». Mêmes informations et mêmes adresses. WhatsApp garde l'ancienne image d'un lien déjà partagé, parfois plusieurs jours.

La page hors ligne quitte son fond beige.

## 3. Fiche des stores (application)

Six captures, la même série pour l'App Store et Google Play : « Ta semaine au club », « Réponds en un geste », « Tout ton planning », « Les tables, et leur podium », « Coach : qui joue samedi ? », « L'appel, déjà rempli ». Faites avec les vrais écrans de la 1.1.0 et un club fictif, aux tailles demandées par chaque store, plus la bannière de Google Play (logo BM sur fond clair).

Textes :
- **Nouveautés** : « Ball Manager change de visage. Accueil, matchs, équipe et tables plus clairs, avec une seule liste de ce qui t'attend. Coachs : convocation en trois étapes, appel déjà rempli, relance au choix. Administrateurs : toute la gestion du club dans l'application. »
- **Description** : « L'app officielle des clubs de basket… » devient « L'application des clubs de basket qui utilisent Ball Manager ». « Officielle » peut laisser croire à une application de la fédération.

Faites **après l'essai sur téléphones** : un écran corrigé rendrait une capture fausse.

## 4. Ordre

| Lot | Contenu | Quand |
|---|---|---|
| A | Emails et mots de l'API | Maintenant, sur une branche. Fusionner dans l'API met en ligne aussitôt : gardé pour le jour de la mise en ligne |
| B | Images de partage, page hors ligne | Maintenant, dans la branche de refonte |
| C | Captures et textes des stores | Après l'essai |

**Le jour de la mise en ligne** : 1. logo animé aux téléphones en 1.0.11 ; 2. API ; 3. site ; 4. application envoyée aux stores ; 5. une fois approuvée, message de mise à jour dans l'application.

**Ensuite, à part** : animations de chargement à partir du logo BM, et film de présentation.

## Retiré, avec accord
- La couleur du club dans les emails : elle reste sur son blason.
- Le bouton de l'email du code.
