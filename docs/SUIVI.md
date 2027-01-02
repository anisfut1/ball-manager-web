# Suivi du projet : le site (`ball-manager-web`)

Le point d'entrée pour reprendre ce dépôt : ce qu'il fait, où on en est, ce qui a été décidé, ce qui reste. À jour au **1er janvier 2027**.

Chaque dépôt a le sien : [API](https://github.com/anisfut1/ball-manager-back/blob/main/docs/SUIVI.md) · [app mobile](https://github.com/anisfut1/ball-manager-app/blob/main/docs/SUIVI.md) (dépôts privés).

> **Dépôt public.** Jamais ici : un nom de personne, une adresse email, un secret, une faille non corrigée. Ces sujets vont dans le suivi de l'API.

## Le site en bref

- **Deux espaces.** Espace club (`/c/{club}`, vouvoiement) : dirigeants et administration. Espace public (`/public/{club}`, tutoiement) : familles, joueurs, coachs, visiteurs.
- **Il affiche, il ne décide pas.** Les règles, les droits et les données sont dans l'API. Une logique métier écrite ici est une erreur.
- **En ligne** sur `www.ball-manager.fr` (Vercel, projet `scsb-osaa`). Une fusion dans `main` met en ligne en deux minutes.

## Ses liens avec les deux autres projets

| Avec | Ce qui les relie |
|---|---|
| **API** | Toutes les données. Les types de `src/lib/api/generated/` viennent de son contrat (`npm run api:generate`, [`API_CLIENT.md`](API_CLIENT.md)) |
| **App mobile** | Mêmes écrans, mêmes textes, mêmes comptes. Le site héberge ce qu'exigent Apple et Google : liens universels, confidentialité, aide, suppression de compte ([`MOBILE_WEB_SUPPORT.md`](MOBILE_WEB_SUPPORT.md)), et renvoie vers les stores |

**Ordre de mise en ligne** quand un changement touche plusieurs projets : migration de la base, puis API, puis site, puis app. Sur une adresse d'essai Vercel, les pages qui demandent une connexion ne répondent pas : c'est normal, l'explication est dans le suivi de l'API.

## Reprendre le travail

Première fois : copier `.env.example` vers `.env.local` et le remplir ([`README.md`](../README.md#installation)). L'API tourne à côté, ou est celle déjà en ligne.

```bash
npm ci
npm run dev
npm run lint && npm run typecheck && npm test && npm run build
```

| Je cherche | C'est ici |
|---|---|
| Une fonction, une page, l'appel API qu'elle fait | [`FONCTIONNALITES.md`](FONCTIONNALITES.md) §3 et §4 |
| Ce qui a changé, et quand | [`FONCTIONNALITES.md`](FONCTIONNALITES.md) §10 |
| Pourquoi un écran est fait ainsi | [`design-plans/`](../design-plans), un fichier par chantier |
| L'apparence : couleurs, texte, logo | [`design-system/scsb/MASTER.md`](../design-system/scsb/MASTER.md) |
| Les règles d'interface, site et application | [`design-system/REGLES_UI.md`](../design-system/REGLES_UI.md) |
| Les sessions et le raccourci installé sur le téléphone | [`PWA_SESSION.md`](PWA_SESSION.md) |
| L'ancienne séparation site / API | [`MIGRATION_TO_API.md`](MIGRATION_TO_API.md) ; [`migration/`](migration/README.md) est le dossier d'octobre, plus tenu à jour |

## Le parcours

| Période | Étape |
|---|---|
| Septembre 2026 | L'API quitte ce dépôt pour le sien |
| Octobre | Tables de marque, dérogations, espace public sans compte, vie d'équipe |
| Novembre | Audit de sécurité ; comptes des licenciés à la place des liens personnels |
| Début décembre | Nouveau design, sondages, plusieurs équipes par joueur |
| 24 au 26 décembre | Refonte de tous les écrans, du plan 04 au plan 30 |
| 27 au 31 décembre | Google et partage, scripts étrangers bloqués, feuilles à récupérer, connexion unique, logos des stores |

## Les chantiers

Tous les plans 04 à 31 sont **faits et en ligne** (ceux de l'app, avec la version 1.0.11). Certains portent sur l'API ou l'app ; ils sont rangés ici avec les autres.

| Plans | Sujet |
|---|---|
| 04, 04a, 04b, 06, 08 | Administration : raccourcis, vouvoiement, textes et messages d'erreur clairs |
| 05, 07, 11 | App : administration, tâches des coachs, pause des rappels |
| 09, 10, 12 | Notifications des coachs, pause pendant les vacances, rappels à l'heure |
| 13, 14, 15, 16, 19, 20 | Suivi : état des services, stats, intégrations, anomalies, dérogations FBI |
| 17, 18, 26 | Équipes et gymnases, suppression d'une équipe vide, page Équipe |
| 21, 23, 24, 25, 27 | Accueil, Matchs, Planning, Entraînements, menus |
| 22, 28, 29, 30 | Sondages, Joueurs, Tables de marque |
| 31 | Aperçu des liens partagés |

| Plan | Sujet | État |
|---|---|---|
| [32](../design-plans/32-page-d-accueil-publique.md) | Page d'accueil publique de `www.ball-manager.fr`, logo BM animé | **En ligne** |
| 33 | « Inscrire mon club » | **En attente** ; surtout de l'API, rangé dans son dépôt (`docs/plans/`) |
| [34](../design-plans/34-une-seule-connexion.md) | Une seule connexion sur tout le site | **En ligne** ; lot 2 fait par le plan 36 |
| [35](../design-plans/35-logos-stores.md) | Logos App Store et Google Play | **En ligne** |
| [36](../design-plans/36-fin-connexion-unique.md) | Fin de la connexion unique (lot 2 du plan 34) | **Codé** ; reste la dernière étape du volet technique, trois jours au moins après la mise en ligne |
| [37](../design-plans/37-logo-anime-app.md) | Logo BM animé à l'ouverture de l'application | **Prêt** : essayé sur un iPhone et un Android le 31/12, envoi en attente |
| [38](../design-plans/38-refonte-app-et-site.md) | Refaire l'application et le site avec la direction de la page d'accueil | **Validé.** Étape 1 (bases) codée sur la branche `claude/refonte-da`, **pas en ligne** : mise en ligne en une fois après l'étape 4. Étape 2 (familles) : les trois lots sont codés (onglets, Matchs, fiche de match ; accueil, résultats, équipe, planning, fiche joueur, tables et podium, sondage ; choix du club, connexion, profil). Étape 3 (coachs) : maquettes validées, les trois lots sont codés (entraînements, séance, appel ; convocation, relance, maillots ; sondages, dérogations). Étape 4 (club et administration) : les quatre lots sont codés. Ensuite : essai sur de vrais appareils, mise en ligne, puis étape 5 (emails, partage, stores). Tous les choix : [`CHOIX.md`](../design-system/CHOIX.md) |
| [39](../design-plans/39-relance-au-choix-et-reservation.md) | Relancer quelques personnes ; réservation de salle pour les coordinateurs | **Validé**, codé dans la branche de refonte, avant l'essai sur téléphones |
| [40](../design-plans/40-emails-partage-stores.md) | Emails, images de partage, fiche des stores (étape 5) | **Validé.** Images et page hors ligne codées ; emails sur une branche de l'API, **à fusionner le jour de la mise en ligne** ; captures des stores après l'essai |
| [41](../design-plans/41-animations-de-chargement.md) | Animations de chargement : le logo au reflet, l'anneau fin | **Validé**, codé dans la branche de refonte |
| [42](../design-plans/42-accueil-plus-court.md) | Accueil et tables, plus courts ; logo d'attente après 0,5 seconde | **Validé**, codé sur la branche `claude/accueil`, **pas en ligne**. Même chantier dans l'application |

**Plan 38, à reprendre aux étapes suivantes** (relevé à la relecture de l'étape 1) :
- étape 4, lot 1 (accueil, menu, Suivi) : fusionné dans la branche de refonte ;
- fiche d'un match : l'API n'y dit pas qu'une réponse FBI est déjà en route ; elle refuse un second envoi, mais « Accepter » y reste actif après un rechargement. À ajouter à l'API ;
- à décider : « Mes équipes » dans le filtre de l'espace club (le compte devrait dire quelles équipes il coache) ; hauteur du titre quand la page a des boutons, sur téléphone ;
- étape 4, lot 2 (joueurs, fiche, accès, tables) : codé. Manques de l'API à décider : « Responsable des tables » n'est pas un rôle de la fiche ; une notification de table ne dit pas la semaine du match ;
- étape 4, lot 3 (réglages, connexions, tâches, réservation) : codé. L'API ne donne ni date ni résultat par action FBI (la maquette en montrait) ; seules les mises à jour FFBB ont un historique ;
- étape 4, lot 4 (sondages du club, plateforme, vouvoiement et mots partout) : codé. Le ton est porté par `FormalTone`, et deux tests empêchent le retour du tutoiement et des mots abandonnés ;
- **à faire dans l'API** : elle ne relance jamais le coach qui envoie la relance d'un sondage d'équipe, mais le compte et le liste parmi les « Sans réponse » ; il peut donc se cocher, et le nombre annoncé dépasse d'un celui des personnes relancées ;
- **à faire dans l'API au moment de la mise en ligne** : ses messages parlent encore de « Intégrations », « synchronisation » et « poste du club » ; les nouveaux mots sont « Connexions », « mise à jour » et « ordinateur du club » ;
- à chaque écran : forme de la page pendant le chargement, textes de panne et confirmations selon `REGLES_UI.md`.

Fait sans plan de ce dossier : feuilles e-Marque à récupérer, dépôt groupé et scores par période (PR 123 à 127), protection contre les scripts étrangers (PR 117), Google (PR 118 et 129).

## Les décisions à respecter

| Décision | Conséquence |
|---|---|
| Un plan, avec maquettes, est validé avant tout code qui touche un écran | Une petite correction se fait directement, et s'annonce |
| Rien n'est retiré, fonction ou information, sans accord | Chaque plan dit ce qui disparaît |
| Une entrée de menu n'est jamais montrée à qui n'y a pas droit | Plan 27 |
| Les visiteurs voient des noms abrégés, sans photo | La règle est dans l'API ; le site l'explique à l'écran |
| Google ne voit que Matchs et Résultats d'un club | `noindex` par défaut ; jamais le club de démonstration |
| Les boutons FBI restent tous affichés | L'ordinateur du club les exécute |
| Les anciens liens personnels s'arrêtent le 31 janvier 2027 | Chacun crée un compte |
| On ne coupe pas ses notifications une par une | Proposé puis abandonné le 26/12 |
| Une même action se fait pareil partout | Un seul modèle de page de liste, un seul bouton de filtre, une seule confirmation : `REGLES_UI.md`. Une règle se change pour tous, ou se respecte |
| Les choix du club sont écrits, avec leur raison | `design-system/CHOIX.md` : une proposition déjà refusée ne revient pas ; sert de base à l'application |
| La couleur du club est rare | Boutons noirs ; elle reste sur le blason, les compteurs et « on attend ta réponse » |
| La page d'accueil ne ressemble pas à une page fabriquée par une IA | Ni slogan, ni colonnes d'arguments, ni titres en majuscules ; le logo animé fait l'identité. Son style est devenu celui du site (plan 38) |
| Le site ne propose plus de s'ajouter à l'écran d'accueil | L'app des stores le remplace ; les raccourcis existants marchent |
| Une nouvelle version d'un outil attend 14 jours | Sauf correctif de sécurité (`.github/dependabot.yml`) |

## Ce qui reste à faire

**D'abord**
1. **Dernière étape du plan 36** (volet technique, suivi dans le dépôt de l'API), trois jours au moins après la mise en ligne du site.
2. **Suivre Google** : le plan du site a été déclaré le 31/12, vérifier qu'il est lu début janvier.

**Ensuite**
- **Étape 4** : l'astérisque des champs obligatoires a disparu partout ; écrire « (facultatif) » sur les champs d'administration qui le sont (fait : réglages au lot 3, ajout d'un club au lot 4).
- **API** : couleur des clubs dans la liste publique, demandes refusées dans `accountPeople` (`CHOIX.md` §6).
- **Mention « Ball Manager est indépendant de la FFBB »** : retirée à la demande du club (31/12). Elle n'était que dans le pied de la page d'accueil ; absente de l'application et de la fiche des stores. Ne pas la remettre. En ligne avec la refonte.
- **Film de présentation (`video/`)** : ne se construit plus, plusieurs écrans qu'il montrait ont été refaits depuis l'étape 1. À refaire avec les nouveaux écrans, après la refonte. Ni le site ni ses contrôles n'en dépendent.
- **PDF de réservation de salle : revoir sa présentation et ses informations**, demandé par le club le 02/01, une fois le design terminé (site et application, même feuille).
- Plan 33, « Inscrire mon club » : un lien sera à ajouter sur la page d'accueil (plan 32).
- Après le 31 janvier : retirer le code des anciens liens personnels.
- Les constats ouverts de [`FONCTIONNALITES.md`](FONCTIONNALITES.md) §8 et §9.

**À savoir**
- Logo de club en JPEG CMJN (format d'imprimerie) : case blanche dans l'image de partage. Redéposer le logo en PNG.
- La bannière de Safari ouvre toujours l'accueil du club dans l'app, même depuis un match.

## Tenir ce fichier à jour

À la fin de chaque chantier, dans la même PR : l'état du plan ici et en tête de son fichier, la décision si elle vaut pour la suite, le reste à faire, puis une ligne datée dans [`FONCTIONNALITES.md`](FONCTIONNALITES.md) §10. Si l'API ou l'app est concernée, son suivi aussi.
