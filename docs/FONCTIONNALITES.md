# Ball Manager — Référentiel des fonctionnalités

**Dernière mise à jour : 2026-12-31** pour les pages du club, l'administration et le journal ; le reste date du 2026-10-08. État constaté dans le code (`ball-manager-web` branche `main`, `ball-manager-back` branche `main`) et dans la base Supabase de production.

Ce document est la **référence fonctionnelle** : ce que fait l'application, pour qui, avec quels écrans, quels appels API, quelles données et quelles tâches automatiques. Il complète, sans les remplacer :

| Document | Rôle |
|---|---|
| [`ball-manager-back/docs/API_ROUTES.md`](https://github.com/anisfut1/ball-manager-back/blob/main/docs/API_ROUTES.md) | Inventaire **généré** des 117 routes de l'API (`npm run docs:routes`), écarts code/contrat inclus |
| [`docs/migration/`](migration/README.md) | Chantier de migration front → back (lots, décisions, risques, architecture cible) |
| `ball-manager-back/docs/*.md` | Détail par domaine : FBI, FFBB, e-Marque, tables, dérogations, multi-clubs, auth |

Sommaire :
1. [Architecture](#1-architecture)
2. [Profils et espaces](#2-profils-et-espaces)
3. [Fonctionnalités par module](#3-fonctionnalités-par-module)
4. [Pages du site et appels API](#4-pages-du-site-et-appels-api)
5. [Tâches automatiques](#5-tâches-automatiques)
6. [Données](#6-données)
7. [Emails](#7-emails)
8. [Constats de l'audit](#8-constats-de-laudit)
9. [Feuille de route](#9-feuille-de-route)
10. [Journal des évolutions](#10-journal-des-évolutions)
11. [Tenir ce document à jour](#11-tenir-ce-document-à-jour)

---

## 1. Architecture

| Brique | Techno | Hébergement | Rôle |
|---|---|---|---|
| Site (`ball-manager-web`) | Next.js 16, React 19 | Vercel, région `dub1` (Dublin) | Affichage, formulaires. Aucune règle métier, aucune requête métier Supabase (seule l'authentification passe par Supabase Auth) |
| API (`ball-manager-back`) | Hono, TypeScript | Railway, Amsterdam | Toute la logique métier, les droits, les intégrations |
| Base de données | Supabase Postgres 17 | `eu-west-1` (Irlande) | 46 tables, RLS activée partout ; photos dans le stockage `licencie-photos` |
| Worker FBI local | Node + Chromium (Playwright) | Mac du club (`ops/fbi-local-worker`) | Connexion FBI depuis une IP acceptée par la FFBB : feuilles e-Marque, dérogations, calendrier |
| Emails | Resend | Domaine `ball-manager.fr` (SPF, DKIM, DMARC) | Invitations, codes d'inscription, mot de passe oublié |
| Tâches planifiées | Horloge de l'API (Railway), GitHub Actions en secours | — | Rappels, synchronisation FFBB, lecture e-Marque ; file FBI traitée par l'ordinateur du club (voir §5) |

Domaine public : `https://www.ball-manager.fr` (`ball-manager.fr` redirige vers `www`).

Sources externes : **FFBB** (API publique : calendrier, résultats, classements, licenciés) ; **FBI** (extranet FFBB, avec identifiants du club : feuilles e-Marque, dérogations officielles, calendrier officiel).

---

## 2. Profils et espaces

**Espace club** (`/c/{club}/…`, compte avec email et mot de passe) :

| Rôle | Ce qu'il voit en plus |
|---|---|
| Tout membre | Accueil, Matchs, Résultats, Joueurs, Planning, classement des tables |
| `coach`, `club_admin` | Entraînements (créneaux, séances, réponses) |
| `responsable_tables` | Tables de marque |
| `coach`, `correspondant_club` (« Coordinateur ») | Dérogations internes (demandes, réponses) |
| `club_admin` | Administration, 3 entrées de menu : **Suivi** (Anomalies, Dérogations FBI, Feuilles), **Tâches coachs**, **Réglages** (Club, Équipes, Gymnases, Connexions). Accès (« Qui a son espace ? »), depuis Joueurs, Réglages et Tables |

**Espace plateforme** (`/platform/…`, `platform_admin`) : liste des clubs, création d'un club, administrateurs de chaque club, maintenance globale. Le `platform_admin` arrive ici après connexion.

> **Fin des liens personnels.** On entre avec un compte (email et mot de passe). Plus aucun lien n'est envoyé ; ceux qui existent s'arrêtent le 31 janvier 2027 (date réglée côté API). L'espace club (Joueurs → Accès, fiche joueur) invite à créer un compte. Les mentions « lien personnel » ci-dessous décrivent les accès encore ouverts d'ici là.

**Espace public** (`/public/{club}/…`, sans compte) : matchs, résultats, fiches joueurs, classement des tables, en lecture libre. Avec un **lien personnel** reçu par email (jeton, pas de mot de passe) : accueil personnel, se positionner sur une table, demandes de dérogation. Ce que le lien permet dépend des drapeaux de la fiche licencié : coach, coordinateur, admin public.

---

## 3. Fonctionnalités par module

Chaque bloc : **ce que ça fait** → écrans → routes API principales (préfixe `/v1`).

### 3.1 Compte et connexion
- **État de connexion toujours affiché** (plan 34) : en-tête public avec le nom et un menu, ou « Se connecter ». L'en-tête et les pages lisent la même décision, `GET /public/clubs/{slug}/viewer`. Pages aux noms abrégés : la raison est écrite.
- **Page d'accueil** (`/`, plan 32) pour une personne non connectée : logo BM animé (une fois par visite, rejoué si on le touche, immobile si l'appareil limite les animations), « Trouvez votre club » (un club : un bouton ; jusqu'à 6 : une liste ; au-delà : une recherche sur le début des mots, sans accents), convocation d'exemple, logos des stores. Le club de démonstration n'y est jamais ; API en panne : la page s'affiche sans les clubs. Un licencié déjà reconnu sur ce navigateur va droit à l'accueil de son club. Personne connectée : rien ne change.
- **`/login` sert à tout le monde** (plan 36). Avec un espace club : l'espace club. Sinon, l'accueil de licencié du club où le compte suit une fiche (choix s'il y en a plusieurs, même en attente de validation). Rien du tout : « Aucun club pour l'instant », avec le chemin à suivre.
- **« Mon espace licencié »** : menu du compte de l'espace club, seulement si une fiche validée est suivie.
- **« Se déconnecter partout »** : menu du compte (espace club), Mon compte (licencié), Profil (app). Après confirmation, ferme toutes les sessions du compte et arrête leurs notifications. Non confirmé par l'API : on le dit et on reste connecté. Ne concerne pas les anciens liens personnels.
- **Une seule connexion** : la session de l'espace club sert à l'espace licencié, et « Espace club » s'ouvre depuis l'espace licencié sans se reconnecter.
- Ancien lien personnel encore présent sur l'appareil : « L'ajouter à mon compte » (Accueil et Mon compte), jamais d'office.
- « Se déconnecter » ferme tout le site sur ce navigateur (espace club, compte licencié, ancien lien personnel) et prévient les autres onglets. L'app du téléphone reste connectée.
- Connexion email + mot de passe (Supabase Auth, côté serveur Next).
- **Invitation** : un admin (club ou plateforme) saisit un email. Si le compte n'existe pas, l'API le crée avec `generateLink` (aucun email Supabase) et envoie l'email Ball Manager « Créer mon mot de passe ». Si le compte existe déjà, la personne reçoit « Nouvel accès ». Une invitation jamais utilisée est renvoyée comme une nouvelle invitation.
- **`/bienvenue`** : la personne choisit son mot de passe ; le lien n'est vérifié qu'à la validation du formulaire (`verifyOtp`, côté serveur), puis elle est connectée et redirigée vers son club.
- **Mot de passe oublié** : `/mot-de-passe-oublie`, même réponse que le compte existe ou non, une demande par minute et par adresse.
- Écrans : `/login`, `/bienvenue`, `/mot-de-passe-oublie`.
- API : `POST /account/password-reset`, `GET /me` (dont `licenseeClubs`), `POST /account/sign-out-everywhere`.

### 3.2 Plateforme
- « Clubs » : ce qui est connecté (FFBB, FBI, e-Marque), code FFBB, état, recherche ; « + » ajoute un club et invite son premier administrateur. Si l'invitation ne part pas, le club existe et l'écran le dit.
- Page par club : administrateurs, autres comptes, « + » pour nommer par email, « Retirer » (jamais le dernier administrateur, raison écrite).
- « Maintenance » (`?vue=maintenance`) : relire les feuilles en erreur, supprimer les fichiers des feuilles (tous les clubs), supprimer les saisons passées d'un club. Ce qui supprime demande avant, en rouge.
- Écrans : `/platform/clubs`, `/platform/clubs/{id}`.
- API : `GET|POST /platform/clubs`, `GET /platform/clubs/{id}/members`, `POST|DELETE /platform/clubs/{id}/admins…`, `POST /platform/maintenance/*`.

### 3.3 Club : réglages, équipes, gymnases, membres
- Réglages : nom, nom court, fuseau horaire, logo, couleur d'accent (branding du club, des emails et de l'espace public).
- La page Club se lit ; chaque ligne ouvre son panneau (`?ouvrir=nom|logo|pause`), un seul « Enregistrer », et seuls les champs changés partent.
- Pause des rappels, dans l'onglet Club : suspend les rappels automatiques du début jusqu'à la date de reprise (vacances). Convocations, matchs déplacés ou annulés toujours envoyés.
- « Personnes », dans l'onglet Club : rôles (nombre, vers Joueurs) et accès (combien ont leur espace) ; puis la page publique du club.
- Équipes : créées par la synchro FFBB ou à la main, modifiables (nom, catégorie, sexe, numéro, active) ; le sexe désambiguïse les noms (« U15 (F) »).
- Gymnases : salles de la saison en cours (nom, active, ordre d'affichage), utilisées par le planning et les dérogations. Deux vues : « Fermetures » (`?gymnase=`, journée ou demi-journée, matchs et entraînements à déplacer) et « Gymnases » (`?vue=gymnases`, proposés aux dérogations).
- Rôles du quotidien (coach, coordinateur, admin de l'espace public) : posés par l'admin dans la fiche de chacun, « Équipes et rôles ». Comptes de connexion et rôles de l'espace club : API complète (lister, inviter, rôles avec portée par équipe), pilotée depuis la plateforme.
- Écrans : `/admin/settings`, `/admin/teams`, `/admin/gymnases`.
- API : `GET|PATCH /clubs/{id}`, `GET|POST /clubs/{id}/teams`, `PATCH …/teams/{teamId}`, `GET|PATCH …/venues…`, `GET|POST …/members`, `PUT …/members/{id}/roles`, `GET …/capabilities`.

### 3.4 Licenciés et fiches joueurs
- Liste des licenciés : **mise à jour automatique depuis FBI chaque jour** (licences validées, export Excel de « Gestion des licences ») avec un bouton « Mettre à jour depuis FBI », ou dépôt du fichier Excel FBI tel quel ; ajout manuel, suppression ; rattachement aux équipes (glisser-déposer + rattachement automatique par catégorie). Un import n'efface rien et ne modifie jamais nom, email, équipe ou rôles.
- Fiche joueur (club) : identité, contact (admin ou la personne elle-même), photo, tous ses matchs et ses statistiques, accès à son espace (admin).
- **Photo** : choisie depuis un fichier (PNG, JPEG…), recadrée et compressée dans le navigateur (WebP 512 px, ~25 Ko), stockée par l'API (512 Ko maximum), l'ancienne photo est supprimée.
- **Fiche publique** : nom, prénom, photo (membres autorisés seulement, jamais un visiteur non connecté), équipes, chiffres de la saison, meilleur match, prochain match, 10 derniers matchs, tables tenues. Jamais de date de naissance, de coordonnées ni de numéro de licence ; les matchs « à vérifier » sont exclus.
- Écrans : `/joueurs`, `/joueurs/{id}`, `/public/{club}/joueurs/{id}`.
- API : `GET|POST /clubs/{id}/licencies`, `GET|DELETE …/licencies/{lid}`, `PATCH …/profile`, `POST|DELETE …/photo`, `POST …/import`, `POST …/import/file`, `POST …/import/fbi`, `GET …/import/status`, `POST …/auto-assign-teams`, `GET /public/clubs/{slug}/players/{lid}`.

### 3.5 Matchs, compositions et statistiques
- Liste des matchs : filtres équipe, domicile/extérieur, période ; journée par journée, à domicile par gymnase réel (nom écrit par la FFBB, jamais dans le code). Chaque ligne donne le numéro, la journée et la compétition ; un match **reporté, annulé ou forfait** porte un badge (heure barrée s'il n'aura pas lieu à cette date) et la journée l'annonce en haut. « Mes équipes » (espace public et app) filtre en un appui pour une personne reconnue. Mêmes règles sur le site et dans l'app.
- Détail d'un match en trois vues : **Infos** (convocation de la personne, informations, outils du coach, officiels, feuille e-Marque), **Équipes** (compositions), **Stats**. Les anciennes adresses `?tab=officiels` et `?tab=emarque` ouvrent Infos à la bonne hauteur. La feuille e-Marque se charge à part : sa panne ne touche pas le reste.
- Liste des matchs : une ligne par match sur toute la largeur, un groupe par gymnase puis « À l'extérieur ». Score avec le club qui reçoit à gauche.
- **Statistiques** : totaux de l'équipe, « Top 3 marqueurs » (photo, points, prénom), liste des joueurs (points en grand, minutes, tirs, fautes), tableau détaillé repliable ; chaque joueur du club mène à sa fiche (club ou publique).
- Garde-fou de publication : une lecture e-Marque « à vérifier » ou en erreur n'est jamais montrée au public.
- Écrans : `/matchs`, `/matchs/{id}` (club et public).
- API : `GET /clubs/{id}/matches`, `GET …/matches/{mid}`, `GET …/documents`, équivalents `/public/clubs/{slug}/…`.

### 3.6 Résultats et classements
- Filtre « Coupes » : un groupe par coupe, tous tours réunis (type de compétition FFBB).
- Résultats groupés par équipe/journée, classements FFBB des poules du club (copiés à chaque synchro).
- Bilan, forme et derniers résultats : un match reporté ne compte jamais ; une égalité ne compte que si le match est joué (la FFBB enregistre parfois 0 – 0). Même règle dans l'API et l'app (`hasResult`).
- Un seul filtre (une équipe ou les coupes), dans l'adresse. Une équipe : rang et bilan, classement, puis tous les résultats, dans une seule colonne.
- Écrans : `/resultats` (club et public).
- API : `GET /clubs/{id}/standings`, `GET /public/clubs/{slug}/standings`.

### 3.7 Tables de marque
- Matchs à domicile, une semaine à la fois (`?weekend=`), vues « Tous », « À pourvoir », « Conflits » et filtre par équipe ; 4 postes : marqueur, chronométreur, délégué de club, arbitre (« pas besoin d'arbitre » possible).
- **Suggestions expliquées** : priorité aux personnes dont l'équipe joue juste avant/après au même endroit, équité sur la saison ; indisponibles listés avec la raison (conflit de match, déjà affecté ailleurs).
- « **Me positionner quand même** » : un joueur dont l'équipe joue sur le créneau peut s'inscrire ; le conflit reste affiché.
- Espace licencié : toucher « + » puis confirmer pour prendre un poste (pour soi, ou pour une personne de son compte), toucher le sien pour se retirer ; coachs et admins désignent n'importe qui.
- Photo de la fiche dans le rond de chaque affectation et suggestion.
- **Classement** de la saison (tables tenues, ex æquo au même rang), podium en verre des trois premiers (la couleur suit le rang, ex æquo compris), visible de tous (photos réservées aux membres autorisés).
- Écrans : `/tables` (`?weekend=`, `?vue=`, `?equipe=`), `/tables/classement` (club) ; `/public/{club}/tables`, `/public/{club}/tables/classement`.
- API : `GET /clubs/{id}/table-assignments`, `GET …/table-suggestions`, `PUT|DELETE …/table-assignments/{role}`, `PUT …/referee-status`, `…/public-access…`, équivalents publics, `GET /public/clubs/{slug}/table-leaderboard`.

### 3.8 Dérogations
Deux circuits distincts :

**a) Dérogations officielles FBI** (admin) : lecture de **toutes** les dérogations du club sur FBI, une carte par match avec l'horaire officiel actuel, une conclusion (« accepté, horaire retenu », « en attente »…), l'historique chronologique de ce que chaque demande change (date, horaire, salle, inversion), et les demandes remplacées par une plus récente. Filtres dont « Conflits », vues « En cours » / « Archives ». Réponse à une dérogation adverse, création d'une dérogation officielle. Le détail d'une dérogation n'est relu que si elle est nouvelle ou modifiée.
- Écran : `/admin/derogations`, carte « Dérogation » du match. Trois groupes (On attend votre réponse, En attente de l'adversaire ou de la FFBB, Terminées). Une réponse déjà en route passe dans « En attente », boutons bloqués, et ne compte plus parmi ce qui est à traiter. Une réponse que FBI ne peut pas recevoir tout de suite est suivie sur la page (en attente, envoyée, non envoyée, incertaine).
- API : `GET /clubs/{id}/derogations`, `POST …/derogations/{did}/respond`, `POST …/matches/{mid}/derogation/check|create`, `POST …/integrations/fbi/check-all-derogations`.

**b) Demandes internes** (coach → coordinateur) : le coach propose un nouveau créneau (disponibilités des gymnases vérifiées), en trois étapes (match, créneau, envoi), discussion par messages, propositions, statut lu selon la personne (« À traiter » pour le coordinateur, « À revoir » pour le coach) ; le coordinateur peut déposer la dérogation officielle FBI depuis la demande. Vues « En cours » et « Archives », filtre par état, suppression des demandes terminées.
- Écrans : `/derogations`, `/derogations/nouvelle`, `/derogations/{id}` (club et public avec lien personnel).
- API : `/clubs/{id}/derogation-requests…` (contexte, liste, création, détail, messages, actions, propositions, officielle, suppression), `GET …/matches/{mid}/derogation-availability|slot-check`, équivalents publics.

### 3.9 Intégrations FFBB, FBI, e-Marque
- **FFBB** : calendrier, scores, équipes, poules et classements ; synchro manuelle ou planifiée ; historique des passages.
- **FBI** : identifiants chiffrés en base (jamais réaffichés), test de connexion, file de jobs (`fbi_jobs`), rapprochement du calendrier officiel, interrupteur de pause global (`platform_settings.fbi_paused_until`).
- **Feuilles e-Marque à récupérer** (Suivi, admin du club) : matchs de championnat et de coupe joués cette saison et sans feuille (ni plateaux, ni brassages, ni 3x3), avec saison, division, date, équipes et numéro à copier ; liste par semaine, avec les dates à copier et le code de division affiché par FBI ; bouton par match qui copie le numéro et ouvre FBI (FBI ignore les critères passés dans l'adresse) ; dépôt de tous les ZIP d'un coup, rangés d'après leur nom (division, numéro et adversaire doivent concorder, sinon dépôt à la main), ou d'une feuille sur la ligne de son match. La personne télécharge elle-même dans FBI, le site n'envoie aucune requête à FBI. La feuille est conservée ; depuis la fiche du match, un admin peut en déposer une autre, et reprendre une feuille remplacée pendant 30 jours. Elle est lue dès le dépôt : score final et score de chaque période (admins), compositions et statistiques. Un fichier qui n'est pas une feuille e-Marque est refusé.
- **e-Marque** : téléchargement de la feuille de match, lecture (texte + OCR), compositions, officiels, stats ; contrôle qualité (somme des points = score, maillots en double) ; document purgé après lecture ; suivi match par match et relance.
- **Anomalies** : planning (gymnase fermé, matchs en même temps, équipe qui joue deux fois) et différences avec FBI ; deux vues, « À traiter » et « Retirées » (`?vue=retirees`). Une anomalie se retire et se remet.
- **Feuilles** (`/admin/feuilles`) : trois vues, « À récupérer », « À vérifier » (`?vue=verifier` : ce qui bloque, publier après confirmation, relancer) et « Toutes » (`?vue=toutes`, filtre `etat`). Une feuille à vérifier réunit ce que disent `emarque-tracking` et `issues`, une ligne par match. `/admin/stats` y renvoie.
- **Dérogations FBI** : « En cours » et « Archives » (`?fbi=archives`), un filtre (`etatfbi` : conflits, puis les états FBI présents). Accepter, refuser et créer passent par une question avant l'envoi à la FFBB ; la question redit tout ce qui change (horaire, salle, inversions). Après un envoi réussi, incertain ou dont la réponse s'est perdue, la page ouverte ne permet pas d'en renvoyer un ; il faut la recharger, après avoir vérifié sur FBI.
- **Compteurs** (admin) : pastille de Suivi (anomalies et feuilles à vérifier + dérogations FBI à répondre), pastille de Réglages (services à vérifier), et un chiffre sur chaque onglet. La pastille se recalcule au chargement et après une action, pas à chaque changement de page.
- **Connexions** (`/admin/integrations`) : FFBB, FBI, ordinateur du club, feuilles et statistiques, rappels, chacun avec son état et ce qu'il faut faire ; dernières mises à jour, le texte technique dans le détail. `/admin/sync` y mène.
- **Page FBI** : opération en cours, cinq actions (feuilles téléchargées, calendrier, dérogations, demandes en attente, connexion), identifiants. L'API ne donne ni date ni résultat par action : la page dit ce que fait chacune.
- Écrans : `/admin/integrations`, `/admin/integrations/fbi`, `/admin/feuilles`, `/admin/issues`.
- API : `/clubs/{id}/integrations…` (FBI, FFBB, sync-runs, process-jobs, parse-documents, reconcile-schedule), `GET …/emarque-tracking`, `POST …/emarque-tracking/{mid}/relaunch`, `GET|POST …/issues…`, `GET /jobs/{jobId}`.

### 3.11 Vie d'équipe — entraînements, planning, réponses (Lot 1)
- **Entraînements** : le coach (ou l'admin) indique les créneaux de la semaine en un écran (« Planifier les entraînements », un créneau par ligne, « + Ajouter un créneau ») ; les séances de toute la période sont créées à l'heure locale du club. Modifier un créneau **à partir d'une date** (le passé ne bouge jamais), l'arrêter, annuler ou modifier **une seule séance** (une séance annulée reste visible).
- **Réponses** : Présent·e / Absent·e / Incertain·e en un clic depuis l'accueil public, modifiable jusqu'au début de la séance. Le coach voit les compteurs et la liste nominative ; un parent ne voit jamais les réponses des autres.
- **Accueil** (espace licencié, plan 42) : le prochain match et, dans la même carte, ce qu'il attend de la personne ; la saison (une ligne par équipe, puis les tables tenues et le rang) ; l'administration et la checklist ; « Mon planning ». Réponse optimiste ; si l'envoi échoue, l'ancienne revient et le message est sous la ligne ; une panne de chargement est dite, avec « Réessayer », et les matchs s'affichent quand même.
- **Règle « fait » d'un match du coach** (la même sur le site et dans l'app, `action-status.ts`) : convocation envoyée, tout le monde a répondu, aucun refus, match inchangé, table complète et maillots attribués.
- **Plusieurs personnes** : un lien personnel ou un compte peut suivre plusieurs personnes. L'accueil a alors **une pastille par personne** (prénom, « Coach » ou équipe, nombre de choses à faire) et ne montre que la personne ouverte ; une seule personne, pas d'onglet. Changer d'onglet change la personne active partout. Le planning les réunit. « Ajouter un enfant » n'apparaît que si un autre licencié du club porte le même nom de famille (ou si plusieurs enfants sont déjà sur le téléphone).
- **Mon planning** (accueil) : les matchs et les entraînements de la personne, ses réponses et ses postes de table, en une seule liste jour par jour : un rendez-vous, une ligne. Le coach y voit une phrase et l'action du moment par match ; la convocation, les maillots et la table se font depuis la fiche du match.
- **Page Entraînements du coach** (site et app ; coachs de l'équipe et admins), trois vues. À venir : le prochain rendez-vous, puis avec les flèches les suivants des 7 prochains jours, matchs compris, avec qui vient, qui est absent, qui n'a pas répondu ; dessous, les autres séances. Passés : l'assiduité, joueur par joueur (5 séances, ou toutes celles que l'API donne), et les séances à relever. Créneaux : ajouter, modifier, arrêter.
- **Annuler une période** (vacances) : deux dates, un motif, les équipes à cocher (tout le club pour un admin) ; une seule notification par personne. Toute notification d'entraînement donne le jour et l'heure ; le motif se lit dans le planning, jamais dans la notification.
- **Présences** : la feuille est remplie d'après les réponses, « Valider les présences » l'enregistre en un geste. « Voir les séances précédentes » : jusqu'à 120 jours.
- **Planning complet** (« Tout voir », depuis « Mon planning ») : matchs FFBB + entraînements, semaine par semaine, filtres Tout / Matchs / Entraînements (et équipe dans l'espace club). Reporté, annulé et forfait portent un badge. Quand l'appareil suit plusieurs personnes, le prénom est écrit à côté de l'équipe. Sur le site, la semaine et les filtres restent dans l'adresse : on les retrouve en revenant d'un match.
- Écrans : `/c/{club}/planning`, `/c/{club}/entrainements`, `/public/{club}/planning`, `/public/{club}/entrainements` (coach / admin), `/public/{club}/accueil`.
- API (préfixe `…/team-life`) : `GET|POST /teams/{teamId}/training-series`, `PATCH|DELETE /training-series/{id}`, `GET /trainings`, `GET|PATCH /trainings/{id}`, `POST /trainings/{id}/cancel|restore`, `GET /planning` ; public : mêmes routes `?token=`, `GET /teams/{teamId}/trainings`, `PUT /trainings/{id}/response`, `POST /action-center`, `POST /planning`. Détail : `ball-manager-back/docs/TEAM_LIFE.md`.

### 3.12 Vie d'équipe — disponibilités des matchs et convocations (Lot 2)
- Trois étapes distinctes : **disponible** (« je peux venir »), **convoqué** (« le coach m'a choisi »), **confirmé** (« je confirme »).
- **Demander les disponibilités** (coach de l'équipe / admin, depuis la fiche match) : les familles répondent Disponible / Indisponible / Incertain·e depuis leur accueil. Aucune convocation n'est créée.
- **Préparer la convocation** (3 écrans) : sélection (disponibles présélectionnés et en tête, statut visible, alerte si un indisponible est choisi), rendez-vous (heure avec raccourcis 45 min / 1h / 1h15 avant, lieu obligatoire à l'extérieur, gymnase du match par défaut à domicile, message du coach), **aperçu réel** du message parent / joueur majeur, puis « Envoyer la convocation ».
- **Message personnalisé** : « Convocation pour Lina avec les U15 (F) » pour un parent, « Bonjour Anis » pour un joueur majeur ; à l'extérieur, rendez-vous et lieu du match toujours séparés ; aucune tournure genrée.
- **Accueil des familles** : la convocation telle qu'envoyée, « Je confirme » / « Lina ne pourra pas venir » en un clic.
- **Suivi coach** : convoqués / confirmés / refus / en attente, qui a décliné ; étape suivante de chaque match sur l'accueil (demander, préparer, suivre).
- **Après envoi** : une modification n'est visible qu'après « Envoyer la mise à jour » (heure ou lieu changés → reconfirmation). Match modifié par la FFBB → alerte qui dit ce qui a changé (« 16:30 au lieu de 15:00 »), les familles gardent la version envoyée ; match joué ou forfait → aucune alerte ; match annulé → plus de confirmation. Envoi dans l'application seulement (pas d'email / SMS en V1).
- Écrans : bloc « Préparer le match » des fiches match `/c/{club}/matchs/{id}` et `/public/{club}/matchs/{id}`, et page `…/matchs/{id}/convocation` (coach / admin) ; accueil public.
- API (préfixe `…/team-life`) : `GET /matches/{id}`, `POST …/availability/open`, `PUT …/convocation/draft`, `POST …/convocation/preview|send` (deux espaces) ; public : `PUT …/availability/response`, `PUT …/convocation/response`.

### 3.13 Vie d'équipe — lavage des maillots (Lot 3)
- Seule tâche gérée, matchs officiels uniquement. **Le logiciel suggère, le coach décide** (rien n'est attribué automatiquement).
- Fiche match (coach / admin) : étape « Maillots » → « Choisir une famille » (« un joueur » chez les seniors), on choisit puis on valide ; « Personne pour l'instant » retire la personne désignée. D'abord les suggérés (convocation confirmée, convoqués, ou disponibles), puis les autres, en un appui (non convoqués, refus, indisponibles en dernier) ; à situation égale, moins de lavages cette saison d'abord, et on évite la personne du match précédent.
- Libellé : « Parent de Lina Martin » (mineur) ou « Sam Essai » (majeur), jamais de nom de famille inventé. Compteur « 1er lavage cette saison ».
- Famille désignée : carte « Maillots — Vous êtes en charge du lavage des maillots après le match » sur l'accueil, bouton « J'ai vu » ; ligne ajoutée à SA convocation si l'attribution est faite avant l'envoi.
- Coach : « Maillots à attribuer » dans « À faire » pour chaque match des 14 prochains jours (« Fait » une fois attribué).
- API (préfixe `…/team-life`) : `GET /matches/{id}/laundry/suggestions` (lecture seule), `PUT|DELETE /matches/{id}/laundry`, public `POST /matches/{id}/laundry/seen`.

### 3.14 Vie d'équipe — page Équipe (Lot 4)
- Espace club : menu « Équipes » (tout membre) → liste des équipes → page de l'équipe. Espace public : badges « Joue en … » / « Coach … » de l'accueil → page de l'équipe (joueurs de l'équipe et ceux qui la gèrent seulement).
- Onglets : **Vue d'ensemble** (prochain match — coach / admin : état de la convocation, « Gérer le match » ; prochain entraînement ; encadrement), **Planning** (celui de l'équipe), **Effectif** (badge Coach ; « Joignable » / « Pas connecté » pour coach / admin seulement, d'après l'accès ouvert et non le lien créé ; la ligne ouvre la fiche). Sous les deux prochains rendez-vous : bilan de la saison, dernier match, rang dans la poule. Un admin voit aussi toutes les équipes du club depuis l'onglet Équipe de l'espace public et de l'app. Pas un CRM.
- API : `GET …/team-life/teams/{id}/overview` (deux espaces) ; planning public filtrable par équipe.
- Rapport complet des Lots 1 à 4 : [`docs/VIE_EQUIPE_RAPPORT.md`](VIE_EQUIPE_RAPPORT.md).
- **Assiduité** (Effectif, coach / admin) : « 2 absences · 1 retard » sur les 8 dernières séances **relevées** (une séance sans relevé ne compte pas).
- **Relance des sans réponse** (fiche match, coach / admin) : « Relancer » marque la relance → « Le coach attend ta réponse » sur l'accueil des personnes concernées ; « Partager le message » (WhatsApp, SMS… depuis le téléphone) ou « Copier le message ». Aucun email / push automatique en V1. API `POST …/team-life/matches/{id}/remind`.
- **Onglet « Équipe »** dans la barre du bas de l'espace public (`/public/{club}/equipes`) : ouvre directement la page de l'équipe, ou la liste si l'appareil en a plusieurs.

### 3.15 Tâches des coachs
- L'admin crée des tâches pour un coach ou pour tous : une seule fois, chaque semaine, toutes les 2 semaines ou chaque mois. Il voit qui les a cochées, semaine par semaine (`?semaine=`), pour tous ou un coach (`?coach=`), et l'historique des coches (`?vue=historique`).
- Le coach les coche dans « Ma checklist », sur son accueil (site et app).
- Écrans : `/admin/taches-coachs`, `/public/{club}/taches-coachs` (admin de l'espace public), app mobile (Administration → Tâches coachs).
- API : `GET|POST /clubs/{id}/coach-tasks`, `PATCH|DELETE …/coach-tasks/{taskId}`, `GET …/coach-tasks/history`, équivalents publics.

### 3.10 Espace public et accueil personnel
- Sans compte : matchs, résultats, classements, fiches joueurs, classement des tables.
- Identification : la personne tape son **prénom et son nom** (ordre libre, fautes tolérées : « exmple camile » retrouve Camille Exemple) ; l'API propose au plus 5 fiches au format « Camille E. », jamais la liste du club. Puis **lien personnel** par email (adresse masquée affichée, rappel « regarde dans tes indésirables »).
- Introuvable : « **Prévenir le club** » (nom, email, message) envoie un email aux administrateurs du club, « Répondre » écrit directement à la personne.
- Accueil personnel : ses équipes (jouées et coachées), prochain match, bilan de la saison (une ligne par équipe, mêmes calculs que la page Résultats), derniers matchs, à faire, ses tables à venir, agenda. « Crée ton compte » n'est montré qu'aux joueurs et parents venus par un lien personnel.
- API : `GET /public/clubs/{slug}`, `POST …/licencies/search`, `POST …/access-requests`, `POST …/licencies/{lid}/request-link`, `GET …/me`, `GET …/home`. L'ancien annuaire `GET …/licencies` répond `410` depuis le 2026-10-08.

---

### 3.16 Google et partage de liens

- Logos App Store et Google Play en bas des pages publiques, sur `/login` et sur `/support` : celui du téléphone, les deux sur ordinateur. Bannière de Safari sur iPhone.
- Titre et description par page de club, aperçu d'un lien partagé (affiche ou score d'un match, bilan d'une équipe, club), plan du site. Jamais un nom de personne.
- Écrans : `/public/{club}/resultats`, `/public/{club}/matchs` (seules pages de club montrées à Google, sauf pour le club de démonstration), `…/partage`, `/sitemap.xml`, `/robots.txt`.
- Images claires, aux couleurs du site, signées « Ball Manager ». Sans logo : marque Ball Manager pour le club, initiales pour un adversaire.
- API : `GET /public/clubs`, `GET /public/logos/{id}` (logos FFBB), puis celles des matchs et des classements.

## 4. Pages du site et appels API

Appels faits **au chargement** de la page (côté serveur). Les actions (boutons, formulaires) sont listées en dessous.

### Espace club (`/c/{club}`)
| Page | Accès | Appels au chargement |
|---|---|---|
| `/dashboard` | membre | `matches.list` ; selon le rôle : `derogations.list`, `issues.list`, `matchSheets.toCollect`, `emarqueTracking.list`, `services.status`, `tables.claimRequests` (admin), `accountLinks.queue` (admin, correspondant), `tables.list` (admin, responsable des tables), `derogationRequests.context/list`. Chaque lecture en panne ne touche que son bloc |
| `/matchs` | membre | `clubs.teams`, `matches.list` |
| `/matchs/{id}` | membre | `matches.get`, `matches.documents`, `matches.derogation`, `derogationRequests.context/list` |
| `/resultats` | membre | `matches.list`, `standings.list` |
| `/joueurs` | membre | `licencies.list`, `clubs.teams` ; selon le rôle : `licencies.importStatus`, `tables.claimRequests`, `accountLinks.queue` |
| `/joueurs/{id}` | membre | `licencies.get`, `clubs.teams`, `tables.listPublicAccess` (admin) |
| `/tables` | admin, resp. tables | `tables.list` |
| `/tables/classement` | membre | `GET /public/clubs/{slug}/table-leaderboard` |
| `/joueurs/acces` | admin, correspondant | `accountLinks.queue` ; admin : `tables.listPublicAccess`, `tables.claimRequests`, `accountLinks.list`. `?vue=inviter`, `?vue=comptes` |
| `/tables/public-access` | | renvoie vers `/joueurs/acces` |
| `/derogations`, `/nouvelle`, `/{id}` | coach, coordinateur, admin | `derogationRequests.context`, `.list`, `.get` |
| `/planning` | membre | `clubs.teams` ; puis `teamLife.planning` (navigateur) |
| `/entrainements` | coach, admin | `clubs.teams` ; puis `teamLife.listSeries/listTrainings`, `derogationRequests.context` (gymnases) |
| `/equipes` | membre | `clubs.teams` |
| `/equipes/{id}` | membre | puis `teamLife.teamOverview`, `teamLife.planning` (navigateur) |
| `/matchs/reservation-salle` | admin, coordinateur | `clubs.teams`, `matches.list` |
| `/sondages` | admin, coordinateur | `polls.list` |
| `/sondages/nouveau` | admin, coordinateur | `polls.categories`, `polls.teams` |
| `/sondages/{id}` | selon le rôle | `polls.get`, `polls.results` |
| `/admin/taches-coachs` | admin | `coachTasks.list` |
| `/admin/integrations` | admin | `integrations.get`, `integrations.syncRuns`, `services.status`, `emarqueTracking.list` |
| `/admin/integrations/fbi` | admin | `integrations.get`, `services.status` |
| `/admin/sync` | admin | renvoie vers `/admin/integrations` |
| `/admin/stats` | admin | renvoie vers `/admin/feuilles?vue=toutes` |
| `/admin/feuilles` | admin | `matchSheets.toCollect`, `emarqueTracking.list`, `issues.list`, compteurs |
| `/admin/issues` | admin | `issues.list`, compteurs |
| `/admin/teams` | admin | `clubs.teams`, `clubs.deletableTeamIds`. `?vue=desactivees`, `?equipe=` ouvre son panneau |
| `/admin/gymnases` | admin | `members.venues` (`GET …/venues`), `members.venueClosures` |
| `/admin/derogations` | admin | `derogations.list`, compteurs |
| `/admin/settings` | admin | `reminderPause.get`, `licencies.list`, `tables.listPublicAccess` |

**Compteurs** (`club_admin`) : `issues.list`, `derogations.list` et `services.status`, une fois chacun par chargement. Le menu les appelle sur toutes les pages de l'espace club ; les onglets réutilisent la même réponse et ajoutent `matchSheets.toCollect` et `emarqueTracking.list` sur les pages de Suivi.

**Menus** (plan 27) : jamais une entrée ni un onglet sans droit. Espace club : `/matchs`, `/resultats` et `/derogations` sont les pages sœurs de « Matchs » (sélecteur en verre à côté du titre) ; `/equipes`, `/joueurs`, `/entrainements` et `/planning` ceux de « Équipes » (`components/shell/club-sections.ts`). Espace public et app : Accueil, Équipe (personne reconnue), Matchs (pages sœurs Matchs, Résultats, et Dérogations pour coach, coordinateur, admin), Tables. Les adresses n'ont pas changé.

Dans le menu, `/admin/issues`, `/admin/derogations` et `/admin/feuilles` sont les pages sœurs de « Suivi » ; `/admin/settings`, `/admin/teams`, `/admin/gymnases` et `/admin/integrations` celles de « Réglages ».

### Plateforme, compte, public
| Page | Appels au chargement |
|---|---|
| `/` sans compte (page d'accueil) | `GET /public/clubs` |
| `/` (aiguillage, connecté) | `GET /clubs`, `GET /platform/clubs` (détecte le platform_admin), `GET /me` (sans espace club) |
| `/platform/clubs` | `GET /platform/clubs` |
| `/platform/clubs/{id}` | `GET /platform/clubs/{id}/members` |
| `/login`, `/bienvenue`, `/mot-de-passe-oublie` | aucun (Supabase Auth / `POST /account/password-reset` à l'envoi) |
| Toute page `/public/{club}/…` | `GET /public/clubs/{slug}/viewer`, seulement si le navigateur a une session (en-tête) |
| `/public/{club}/matchs` | `GET /public/clubs/{slug}`, `…/matches` (paginé), `…/teams` |
| `/public/{club}/matchs/reservation-salle` (coordinateur, admin) | `…/matches` (le mois), `…/teams` |
| `/public/{club}/matchs/{id}` | `…/matches/{mid}`, `…/documents` |
| `/public/{club}/resultats` | `…/matches`, `…/standings` |
| `/public/{club}/partage[?equipe=]`, `/public/{club}/matchs/{id}/partage` | image d'un lien partagé : `GET /public/clubs/{slug}`, puis `…/matches` et `…/standings`, ou `…/matches/{mid}` ; logos : `GET /public/logos/{id}` ou notre stockage |
| `/sitemap.xml`, `/robots.txt` | `GET /public/clubs`, puis `…/matches` et `…/standings` par club ; aucun appel pour `robots.txt` |
| `/public/{club}/joueurs/{id}` | `…/players/{lid}` |
| `/public/{club}/tables` | `…` puis, avec lien personnel, `…/table-assignments` |
| `/public/{club}/tables/classement` | `…/table-leaderboard` |
| `/public/{club}/accueil` | avec lien personnel : `…/me`, `…/home` |
| `/public/{club}/equipes` | avec lien personnel : `…/home` (chaque lien de l'appareil) |
| `/public/{club}/equipes/{id}` | avec lien personnel : `…/team-life/teams/{id}/overview`, `…/team-life/planning?teamId=` |
| `/public/{club}/derogations…` | avec lien personnel : `…/derogation-requests…`, `…/derogations` |

### Actions (côté navigateur)
| Domaine | Actions et routes |
|---|---|
| Feuilles e-Marque | déposer ou remplacer (`POST …/match-sheets/{mid}`), reprendre une ancienne (`POST …/match-sheets/{mid}/restore/{did}`) |
| État des services | `services.status` (`GET /clubs/{id}/services-status`) |
| Pause des rappels | `reminderPause.get/set/end` (`GET\|PUT\|DELETE /clubs/{id}/reminders-pause`) |
| Réglages, équipes, gymnases | `clubs.update` (`PATCH /clubs/{id}`), `clubs.createTeam/updateTeam`, `members.updateVenue` |
| Licenciés | `licencies.create/importFile/requestFbiImport/importStatus/remove/autoAssignTeams/updateProfile/uploadPhoto/deletePhoto` |
| Tables | `tables.assign/unassign/suggestions/setRefereeStatus/personalLink/resetPublicAccess` |
| Dérogations FBI | `derogations.respond`, `matches.checkDerogation/createDerogation`, `integrations.checkAllDerogations` |
| Intégrations | `integrations.saveFbi/testFbi/processFbiJobs/parseFbiDocuments/triggerFbiScheduleReconciliation/triggerFfbbSync`, `jobs.pollUntilTerminal`, `emarqueTracking.relaunch`, `issues.resolve` |
| Plateforme | `platform.createClub/grantClubAdmin/revokeClubAdmin/purgeEmarqueDocuments/deleteOldSeasons/retryFailedEmarqueImports` |
| Public (lien personnel) | `request-link`, positionnement tables, demandes de dérogation, réponse aux dérogations, dérogation officielle |

---

## 5. Tâches automatiques

| Quoi | Où | Fréquence | Effet |
|---|---|---|---|
| Rappels et notifications en attente | horloge de l'API (Railway) | 5 min | Rappels à l'heure, reprise des envois en échec |
| Synchro FFBB | horloge de l'API | 15 min, rien de 22 h à 7 h | Clubs dus, au plus une fois par heure chacun ; laissée à l'ordinateur du club quand il tourne |
| Lecture des feuilles e-Marque | horloge de l'API | 10 min | Feuilles déjà reçues |
| `fbi-frequent-sync.yml` | GitHub Actions (API) | demandé toutes les 15 min, 5 à 13 h en réalité | Tâches FBI (empiler, traiter) ; rappelle les trois ci-dessus en secours |
| `/internal/cron/fbi-reachability` | appelée par le workflow GitHub | à chaque passage | Mesure si FBI répond depuis l'API |
| Worker FBI local | Mac du club (`npm run fbi:local-worker`) | en continu, passes espacées | Traite la file FBI ; fait aussi la synchro FFBB quand il tourne, l'API s'abstient alors |

Types de jobs FBI (`src/jobs/`) : découverte/téléchargement e-Marque, vérification d'une dérogation, vérification de toutes les dérogations, rapprochement du calendrier, test de connexion.

---

## 6. Données

Schéma `public`, RLS partout ; les migrations de `ball-manager-back/supabase/migrations` font foi. Relevé du 2026-10-08 : 46 tables, davantage depuis (sondages, feuilles déposées, pause des rappels).

| Domaine | Tables |
|---|---|
| Clubs et accès | `clubs`, `club_memberships`, `membership_roles`, `platform_admins`, `profiles`, `platform_settings`, `licencie_public_tokens` |
| Licenciés, équipes | `licencies` (~183), `teams`, `ffbb_team_engagements`, `competitions`, `pools` |
| Matchs | `matches` (~153), `match_change_history` (~40 000), `venues`, `club_venues`, `club_scheduling_rules` |
| e-Marque et stats | `emarque_imports`, `match_documents`, `match_participants`, `player_match_stats`, `match_coaches`, `match_officials`, `match_table_officials`, `shot_events` |
| Tables de marque | `table_assignments`, `match_referee_overrides` |
| Dérogations | `fbi_derogation_checks` (85), `fbi_derogation_creations`, `fbi_derogation_responses`, `derogation_requests`, `derogation_proposals`, `derogation_messages` |
| FBI technique | `fbi_credentials` (chiffré), `fbi_integration_status`, `fbi_jobs`, `fbi_schedule_discrepancies` (~631), `fbi_reachability_checks`, `fbi_saved_sessions`, `fbi_session_traces`, `fbi_probe_events`, `fbi_probe_tokens` |
| Synchronisation | `sync_runs`, `sync_locks` |
| Diagnostic | `debug_image_captures`, `emarque_debug_cells` |

Stockage : `licencie-photos` (privé, accès par URL signée seulement, 512 Ko max, WebP/JPEG/PNG). Bucket `emarque` (privé) : feuilles du worker gardées 30 jours, feuille active déposée à la main conservée, feuille remplacée supprimée après 30 jours.

---

## 7. Emails

Tous envoyés par l'API via Resend, depuis `ball-manager.fr`, avec version texte, sans emoji, raison de l'envoi indiquée.

| Email | Expéditeur affiché | Déclencheur | Lien |
|---|---|---|---|
| Lien personnel | nom du club | « Recevoir mon lien » (espace public) | `/public/{club}/…?token=` |
| Invitation | Ball Manager | admin nommé, membre ajouté, nouveau club | `/bienvenue?token_hash=…&type=invite` |
| Nouvel accès | Ball Manager | rôle ajouté à un compte existant | `/c/{club}/dashboard` |
| Nouveau mot de passe | Ball Manager | « Mot de passe oublié » | `/bienvenue?…&type=recovery` |

Variables : `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_REPLY_TO` (facultative), `PUBLIC_APP_URL` (`https://www.ball-manager.fr`).

---

## 8. Constats de l'audit

| # | Constat | Gravité | Proposition |
|---|---|---|---|
| A-1 | Contrat OpenAPI annonçait `GET /clubs/{id}/sync-runs` alors que la route est `/integrations/sync-runs` | Faible | **Corrigé** le 2026-10-08 ; l'inventaire généré signale désormais tout écart |
| A-2 | Gestion des membres et rôles côté club : API sans écran dédié | Info | **Couvert** : les rôles du quotidien se posent dans la fiche d'une personne (décision du 2026-10-08) |
| A-3 | Routes sans appelant dans le site : `GET /clubs/{id}/emarque-imports`, `POST /clubs/{id}/matches/{mid}/derogation/respond` (doublon de `/derogations/{did}/respond`) | Faible | Garder (outil) ou retirer après vérification |
| A-4 | Nom d'expéditeur des emails de compte affiché « noreply@… » dans Gmail malgré `Ball Manager <…>` dans le code | Moyen | En cours : relire l'en-tête `From:` d'un email reçu |
| A-5 | Accès FBI dépendant du Mac du club (FBI bloque les adresses des hébergeurs) | Élevé | Worker dédié toujours allumé (mini-PC / VPS dont l'IP est acceptée), supervision |
| A-6 | Anti-rafale « mot de passe oublié » en mémoire, par instance | Faible | Limiteur partagé (table ou Redis) si abus constaté |
| A-7 | Recherche d'un compte par email en parcourant les comptes (`listUsers`) | Faible | Fonction SQL dédiée quand le nombre de comptes grandira |
| A-8 | Photos de licenciés, joueurs souvent mineurs | Info | **Accès restreint** (lot P-4) : photos réservées aux membres du club autorisés, jamais à un visiteur non connecté ; celle d'un mineur, ou d'une fiche sans date de naissance, à son équipe, ses coachs, les admins du club et les comptes rattachés à sa fiche ; URL signées valables 1 h |
| A-13 | Annuaire complet des licenciés lisible sans compte (`GET …/licencies`, risque R-013 de `docs/migration/`) | Élevé | **Corrigé** le 2026-10-08 : recherche prénom + nom (5 résultats max, initiale du nom), ancien endpoint fermé (`410`) |
| A-14 | Revendication d'une fiche sans adresse connue : le lien part à l'adresse saisie sans validation (risque R-018 de `docs/migration/11` §7.9) | Moyen | **Corrigé** le 2026-10-08 : aucun envoi automatique, la demande attend la décision d'un admin (« Demandes à valider » sur `/joueurs/acces`, expiration 14 jours, 5 demandes/h par IP) |
| A-9 | Tables de diagnostic encore présentes (`debug_image_captures`, `emarque_debug_cells`, `fbi_probe_*`, `fbi_session_traces`) | Faible | Purge planifiée ou suppression |
| A-10 | `match_change_history` ~40 000 lignes et en croissance | Faible | Rétention (ex. saison en cours) |
| A-11 | Vérification de chaque appel API par aller-retour Supabase Auth (`getUser`) | Faible | Vérification locale du JWT (clés asymétriques) si la latence le justifie |
| A-12 | Membres d'un club : un `platform_admin` n'accède à `/c/{club}` que s'il en est membre | Info | Comportement voulu ; se nommer admin depuis la plateforme |

---

## 9. Feuille de route

Le chantier de migration front → back et ses lots (LOT-02 à LOT-13) sont suivis dans [`docs/migration/00-suivi-progression.md`](migration/00-suivi-progression.md) ; ils ne sont pas répétés ici.

L'état des chantiers et les prochaines étapes sont dans [`SUIVI.md`](SUIVI.md).

**Maintenant**
- A-4 : nom d'expéditeur « Ball Manager » dans Gmail.
- Valider en réel le parcours invitation → `/bienvenue` → connexion.

**Ensuite**
- A-5 : supervision et redémarrage automatique du worker FBI, demande d'accès officiel à la FFBB.
- Classement des tables : filtres par équipe / période.
- Notifications (email ou push) : table à tenir, dérogation reçue.

**Plus tard**
- A-9, A-10 : nettoyage des données techniques.
- A-6, A-7, A-11 : passage à l'échelle (plusieurs clubs).
- Onboarding self-service d'un nouveau club (paiement, configuration FFBB/FBI guidée).

---

## 10. Journal des évolutions

Les plus récentes d'abord. Historique complet : `git log` des deux dépôts et [`docs/migration/CHANGELOG.md`](migration/CHANGELOG.md).

**2027-01-02**
- **Accueil et tables, plus courts** (plan 42, pas en ligne) : « À faire », « Déjà fait » et « Mon agenda » réunis dans « Mon planning », sans doublon ; prochain match avec les deux logos, « vs » et la réponse dessous ; la saison en une carte ; checklist repliée. Tables : podium en tête, prochaine table avec sa date, quatre postes visibles par match ; prendre un poste demande confirmation, et un compte peut inscrire chaque personne de la famille. La fiche du match mène à sa table. Le nombre de tables d'un mineur était toujours à zéro sur l'accueil (classement lu sans dire qui regarde) : corrigé, et les noms sont entiers dans le classement de l'espace club. Logo d'attente après 0,5 seconde.

**2027-01-01**
- **Animations de chargement** (plan 41, pas en ligne) : une page encore en gris après 0,5 seconde montre le logo BM traversé par une ombre (`SlowLogo`, CSS seul) ; les boutons et petites attentes ont un anneau fin (`Ring`). Dans les sondages, « Sans réponse » vide dit « Personne à relancer » : le coach qui envoie n'y figure pas, même sans réponse.
- **Images de partage et page hors ligne** (plan 40, pas en ligne) : fond clair, Inter, blasons ronds, perdant en gris ; mêmes adresses et mêmes informations, plus « À domicile » ou « À l'extérieur » (quand on le sait) et le gymnase d'un résultat. WhatsApp garde parfois l'ancienne image plusieurs jours. La version du service worker passe à `bm-v2` : à augmenter à chaque changement de `offline.html`.
- **Relance au choix et réservation de salle** (plan 39, pas en ligne) : les coachs cochent, parmi les « Sans réponse », les personnes à relancer (`licencieIds`, déjà accepté par l'API) ; « Tout choisir » ne prend que les personnes affichées ; une telle relance compte pour tout le sondage. « Réservation de salle » s'ouvre aux coordinateurs, dans l'espace du club (`VENUE_BOOKING_ROLES`) et dans celui des licenciés (`/public/{club}/matchs/reservation-salle`, `canBookVenues`), avec les matchs publics.
- **Refonte, administration, lot 4** (plan 38, pas en ligne) : Sondages du club en trois vues (en cours, brouillons, terminés) ; création en trois étapes sur téléphone, qui dit à combien de personnes le sondage part ; résultats, personnes et relances sur une page ; Plateforme en deux vues (clubs, maintenance), ajout d'un club dans un panneau. Tout l'espace du club vouvoie, y compris les écrans partagés avec les coachs ; « synchronisation » et « Impossible de » disparaissent des écrans.
- **Refonte, administration, lot 3** (plan 38, pas en ligne) : Réglages passe de cinq à quatre pages, « Connexions » réunit Intégrations et Synchronisation ; le club se lit, chaque ligne ouvre son panneau ; Gymnases en deux vues ; Tâches des coachs avec avancement, filtre par coach et historique ; Réservation de salle, un mois à la fois, sans compter les matchs annulés ou reportés. Une mise à jour FFBB ratée n'est plus annoncée en vert.
- **Refonte, administration, lot 2** (plan 38, pas en ligne) : Joueurs, une ligne par personne et un seul filtre ; la fiche se lit, chaque ligne ouvre son panneau (équipes et rôles, coordonnées, accès), dix chiffres par match dépliés ; « Qui a son espace ? » (`/joueurs/acces`) réunit demandes, invitations et comptes ; Tables de marque, une semaine à la fois, filtre par équipe, on choisit une personne puis on valide.
- **Refonte, administration, lot 1** (plan 38, pas en ligne) : l'accueil du club dit quoi faire (« À traiter », une ligne par sujet) ; Suivi passe de cinq onglets à trois pages ; une question avant tout envoi à la FFBB ; un match reporté, annulé ou forfait n'est plus « Prochain match ». « Synchronisation » est dans Réglages.
- **Fiche d'une personne** : changer ses équipes dans « Équipes et rôles », puis enregistrer le profil sans recharger la page, ne remet plus l'ancienne équipe. L'équipe n'est envoyée que si elle est choisie dans le profil.
- **Demande officielle (FBI)** : si la conversation change de créneau pendant que la page est ouverte, le formulaire prend le nouveau. Ce qui a déjà été saisi reste.

**2026-12-31**
- **Refonte, coachs, lot 2** (plan 38, pas en ligne) : « Préparer le match » sur la fiche, trois étapes, un seul bouton noir ; la convocation a sa page (`/matchs/{id}/convocation`), trois étapes sur téléphone, tout d'un coup sur ordinateur, brouillon enregistré au fil de l'eau ; un seul panneau de relance (match, séance, sondage), le message se copie même quand la relance est bloquée ; maillots : on choisit puis on valide, « Personne pour l'instant » retire.
- **Refonte, coachs, lot 1** (plan 38, pas en ligne) : Entraînements en trois vues (À venir, Passés, Créneaux), prochain rendez-vous en tête, assiduité sur cinq séances ou toutes ; une séance ouvre sa page, l'appel garde « Valider » sous le pouce ; « Réessayer » en cas de panne. Adresses `?vue=passes`, `?vue=creneaux` ; `?equipe=` et `?seance=` inchangées.
- **Refonte, familles, lot 3** (plan 38, pas en ligne) : un titre par étape pour entrer dans son espace, code en six cases, « Voir les matchs du club » quand on attend une réponse ; Mon compte : une seule liste, « Afficher » change de personne, « Ne plus suivre » et « Me déconnecter partout » demandent confirmation, entrée vers l'espace du club ; page de connexion commune en une seule carte.
- **Refonte, familles, lot 2** (plan 38, branche `claude/refonte-da`, pas en ligne) : accueil, résultats, équipe, planning, fiche joueur, tables et podium en verre, réponse à un sondage. Tous les choix du club dans [`design-system/CHOIX.md`](../design-system/CHOIX.md).
- **L'application sur les stores** (plan 35) : logos App Store et Google Play en bas des pages publiques, sur la connexion de l'espace club et sur l'aide ; bannière de Safari sur iPhone. Ils remplacent « Ajouter à l'écran d'accueil ».
- **Une seule connexion en ligne** (plan 34, lot 1), préparée le 28.
- **Refonte, étape 1** (plan 38, branche `claude/refonte-da`, pas en ligne) : nouvelles bases du site. Matchs : filtre unique, plusieurs équipes à la fois (`?team=a,b`), nombre de matchs par équipe. La recherche d'équipe est remplacée par la grille.
- **Application : logo BM animé à l'ouverture** (plan 37), codé, à essayer avant l'envoi. Rien ne change sur le site.
- **Page d'accueil publique** (plan 32) avec le logo BM animé. Elle remplace la connexion dans Google (`/login` passe en `noindex`).
- **Fin de la connexion unique** (plan 36) : `/login` amène aussi les licenciés chez eux ; « Mon espace licencié » dans le menu du club ; « Se déconnecter partout ». « Mon compte » ne colle plus aux bords de l'écran sur téléphone.
- L'API passe à Hono 5, le site à Next 16.5.3. Une nouvelle version d'un outil attend désormais 14 jours, sauf correctif de sécurité.
- L'ancienne API sur Vercel est supprimée ; tout passe par Railway depuis le 24.

**2026-12-30**
- Google : le club de démonstration n'est jamais proposé. Plan du site déclaré dans Google Search Console.
- Site installé sur le téléphone : « Me reconnaître » n'apparaît que sur les pages ouvertes à tous.

**2026-12-29**
- **Feuilles à récupérer** (Suivi, admins) : matchs joués sans feuille, par semaine, avec le code de division et le numéro à copier dans FBI ; dépôt groupé des ZIP, chacun rangé tout seul ; une feuille remplacée se reprend pendant 30 jours. Le site n'envoie rien à FBI. Championnats et coupes de la saison en cours seulement.
- Fiche du match, admins : score final et score de chaque période lus sur la feuille.
- Résultats : filtre « Coupes », tous les tours d'une coupe réunis.
- Sécurité : seuls les scripts du site s'exécutent (politique posée à chaque page par `src/proxy.ts`). Marche arrière : `CSP_REPORT_ONLY=1`.

**2026-12-28**
- **Une seule connexion, lot 1** (plan 34) : l'en-tête public montre toujours si on est connecté ; « Se déconnecter » ferme tout le site sur ce navigateur ; les pages aux noms abrégés disent pourquoi. Une seule connexion pour l'espace club et l'espace licencié : `GET /public/{slug}/compte/session` rend aussi la session de l'espace club.

**2026-12-27**
- Google et partage de liens : un titre et une description par page de club, une image d'aperçu par match, équipe et club (`src/features/share/`, routes `…/partage`), plan du site et `robots.txt`. Les pages d'un club sont cachées à Google **par défaut** (`public/[clubSlug]/layout.tsx`) ; seuls Résultats et Matchs lèvent l'interdiction. Jamais un nom de personne dans ces textes et images. `robots.txt` ne cite pas les pages cachées : un robot refusé à l'entrée ne lirait pas leur `noindex`.

**2026-12-25**
- Première visite : la page n'est plus rechargée d'elle-même quand le Service Worker s'installe (saisie perdue, erreur React 419).
- Réglages, Équipes et Gymnases : listes d'abord, formulaires dans un panneau ; équipes sans catégorie signalées, doublons refusés, équipe vide supprimable.
- Réglages, Intégrations : deux cartes (FFBB, FBI) ; page FBI réorganisée. Les boutons FBI sont exécutés par l'ordinateur du club, jamais par le serveur.
- Tables de marque : une ligne par semaine (lundi au dimanche, matchs en semaine compris) puis par match, avec les postes qui manquent ; filtres « À pourvoir » et « Conflits » ; « Mes tables » dans l'espace public. Matchs annulés, reportés ou forfaits : marqués, sans table à tenir, hors classement. Un coach est pris pendant le match de son équipe. Les notifications donnent le poste, la date, le match et la salle.
- Joueurs : équipes réduites à l'arrivée (« Tout ouvrir », « Tout réduire »), mémorisées au retour d'une fiche ; filtres d'un admin (Pas connectés, Sans email, Sans équipe, Coachs, Plus dans FBI, avec les noms) ; demandes, FBI et comptes dans une seule carte repliée ; « Pas connecté » à la place de la pastille de compte ; suppression possible depuis la fiche.
- Joueurs : un bouton « Rôles » (liste et fiche) à la place de trois icônes. Un coach a toujours au moins une équipe, nommer un admin demande une confirmation, et un coach sans équipe est signalé.
- Page Équipe : bilan de la saison, dernier match et rang ; fiche d'un joueur en touchant son nom ; dans l'Effectif, « Joignable » ou « Pas connecté » (accès ouvert, même règle que les sondages) à la place de « Lien actif » ; toutes les équipes pour un admin.
- Menus plus courts : Résultats et Dérogations dans Matchs ; Joueurs, Entraînements et Planning dans Équipes. Dérogations n'apparaît que pour qui y a droit.
- Espace public et app : un coach ne voit que les demandes de dérogation de ses équipes, et les siennes.
- Suivi, onglet Stats (sans plateaux, brassages ni 3x3) : matchs à vérifier d'abord, le reste en groupes (En attente, Sans feuille, Publiées) sur une ligne par match.
- Suivi, onglet Synchronisation : « État des services » (rappels, FFBB, ordinateur du club, stats e-Marque), avec un compteur sur l'onglet et dans le menu quand un service est à vérifier. Feuilles e-Marque en 4 cases au lieu de 11.
- Réglages, onglet Club : pause des rappels automatiques pendant les vacances.

**2026-12-24**
- **L'API passe de Vercel à Railway.** Elle lance elle-même rappels, synchro FFBB et lecture des feuilles depuis le 25.
- Réglages, onglet Club : raccourcis « Membres et accès ».
- Administration du club : menu réduit de 9 à 3 entrées (Suivi, Tâches coachs, Réglages) ; les autres pages deviennent des onglets, à la même adresse.
- Compteurs de « Suivi » (admin) : pastille dans le menu (anomalies + dérogations FBI à répondre) et chiffres sur les onglets Anomalies et Dérogations FBI. Rien à zéro ni si l'API échoue.
- Textes de l'administration : vouvoiement, fin du vocabulaire technique ; erreurs FBI et FFBB traduites par l'API en messages clairs.
- App mobile : administration rangée comme le site, avec compteurs, et gestion des tâches des coachs (en attente d'une nouvelle version sur les stores).

**2026-12-12 au 2026-12-15**
- **Sondages, qui voit quoi** (plan 30) : les réponses aux entraînements et aux matchs ne sont visibles que des coachs de l'équipe et des admins, sans réglage possible. Pour un sondage libre, l'interrupteur « Montrer les résultats » (désactivé par défaut, modifiable après l'envoi) montre les totaux, jamais les noms, à ceux qui ont répondu ; terminé, il reste 14 jours sur leur accueil. Relance automatique 48 h avant la fin, au plus tôt 24 h après l'envoi, aucune sous 36 h. Le message d'une relance s'affiche dans le sondage.
- **Plusieurs équipes par joueur** : une principale et d'autres, dans « Équipes et rôles » (page Joueurs ou fiche). Il reçoit entraînements, matchs, convocations et sondages de chacune, et a une ligne dans chaque équipe.
- **Deux matchs en même temps** : un joueur ou un coach de plusieurs équipes est prévenu sur son accueil ; le coach le voit sur la page du match et en choisissant les convoqués. Jamais bloquant.
- **Coachs d'une équipe** : bouton « Coachs » de la page Joueurs (admins). Plusieurs coachs par équipe, plusieurs équipes par coach, mêmes droits pour tous.
- Sondages du club : création, envoi, réponse depuis l'espace licencié, résultats par catégorie, relances, export, réouverture. Titre obligatoire, publics « staff » et « coachs ».
- **Sondages d'équipe sur le site** (coachs, espace public) : créer et envoyer (un choix, plusieurs, texte libre ; une ou plusieurs équipes ; fin en 24 h, 3 jours, 1 ou 2 semaines, ou autre date), suivre qui a répondu quoi, relancer (3 fois au plus, 12 h d'écart), clore, rouvrir, supprimer. Rien ne part avant l'aperçu ; quitter un formulaire commencé demande. Mêmes règles que l'app. Écrans : `/public/{club}/sondages`, `/public/{club}/sondages/nouveau?equipe=…`, `/public/{club}/sondages/{id}/resultats`, bouton « Nouveau sondage » et raccourci « Sondages » de l'accueil du coach, « Sondages de l'équipe » de la page de l'équipe. `/public/{club}/sondages/{id}` reste l'écran de réponse. API : `POST /v1/public/clubs/{slug}/team-polls` (`/list`, `/{id}/results`, `/recipients`, `/remind`, `/close`, `/reopen`, `/delete`).
- Relance des réponses aux entraînements, avec historique et limites.
- Message facultatif d'une relance (entraînement, disponibilité, convocation) : lu sur l'accueil, « Relance de ton coach », par les personnes relancées qui n'ont pas encore répondu. Jamais dans la notification.

**2026-12-06 au 2026-12-11**
- Lieu d'un match : toucher l'adresse ouvre l'itinéraire. Calendrier d'équipe : abonnement depuis la page Équipe.
- Rattachements : file de validation en tête de Joueurs, explication pour une fiche sans adresse.
- Confidentialité : page publique de suppression de compte, affichage réduit des licenciés pour les visiteurs, photos à accès restreint, pages de personnes non indexées.

**2026-12-01 au 2026-12-03**
- Refonte du design (« la feuille de match », puis « le tableau d'affichage »).

**2026-11-27 au 2026-11-30**
- Comptes des licenciés : connexion par email et mot de passe, écran « Comptes rattachés », pastille d'accès dans Joueurs.
- Tâches coachs : page admin et checklist de la semaine.

**2026-11-02 au 2026-11-25**
- Sécurité : audit du site, en-têtes, lien personnel gardé dans un cookie HttpOnly, dépendances corrigées. Lien personnel expiré signalé clairement.

**2026-10-13 au 2026-10-22**
- App mobile : retrait de Capacitor, remplacé par l'app Expo.
- Anomalies : page par sections, boutons « Retirer » et « Remettre », rencontres et coachs concernés affichés.
- Dérogations officielles : modification de la salle, délais d'envoi à FBI allongés.
- Réservation salle : planning mensuel exportable en PDF. Gymnases : indisponibilités avec conflits.

**2026-10-10**
- Vie d'équipe : assiduité simple dans l'Effectif, relance des sans réponse depuis la fiche match, onglet « Équipe » dans la barre du bas publique.
- Vie d'équipe, Lot 4 : page Équipe (vue d'ensemble, planning, effectif) dans les deux espaces ; menu « Équipes » ; badges de l'accueil cliquables. Rapport final : `docs/VIE_EQUIPE_RAPPORT.md`.
- Vie d'équipe, Lot 3 : lavage des maillots (suggestions équitables, le coach décide, « J'ai vu » côté famille, ligne dans la convocation).
- Vie d'équipe : le coach qui joue dans l'équipe qu'il coache n'est plus interrogé (ni entraînement, ni disponibilité / convocation de match) et ne compte plus dans les « sans réponse ».
- Entraînements : « Dernières séances » (les 2 dernières) pour noter les retards et les absents (présence réelle, distincte de la réponse prévue).
- Vie d'équipe, Lot 2 : disponibilités des matchs, convocations personnalisées (aperçu, envoi dans l'application, confirmations en un clic, mise à jour explicite, alerte si la FFBB modifie le match).

**2026-10-09**
- Vie d'équipe, Lot 1 : entraînements (créneaux de la semaine, séances, annuler / modifier), réponses Présent / Absent / Incertain, accueil public « À faire » (plusieurs enfants sur le même téléphone), planning matchs + entraînements dans les deux espaces.
- Dérogations : emails au coordinateur (lien vers l'espace public) quand un coach fait ou repropose une demande, quand un club adverse demande une dérogation sur FBI, et quand une dérogation reçoit une réponse (une seule fois par événement).

**2026-10-08**
- Joueurs : licenciés importés automatiquement depuis FBI chaque jour (licences validées) + bouton « Mettre à jour depuis FBI » + dépôt du fichier Excel ; fin du copier-coller.
- Espace public : une fiche sans email ne reçoit plus de lien automatiquement ; l'admin approuve ou refuse la demande (R-018, anti-troll).
- Espace public : « retrouve ton nom » par prénom + nom (fautes et ordre tolérés), « Prévenir le club » si introuvable ; annuaire public fermé (R-013).
- Comptes de A à Z : emails Ball Manager (invitation, nouvel accès, mot de passe oublié), pages `/bienvenue` et `/mot-de-passe-oublie`.
- Plateforme : arrivée sur Clubs, page par club pour nommer/retirer les administrateurs.
- Performance : API à Dublin (à côté de la base ; sur Vercel à l'époque), pages déjà vues gardées 30 s.
- Emails : délivrabilité (contenu, lien vers le domaine officiel, Reply-To), rappel « indésirables » dans l'espace public.
- Tables de marque : classement de la saison (podium), photo dans les affectations, « se positionner quand même ».
- Joueurs : photo depuis un fichier (compressée), fiche joueur publique, lien vers la fiche depuis les stats.
- Stats de match : vue mobile (totaux, top 3 marqueurs, liste).
- Dérogations : historique chronologique des changements (date, horaire, salle, inversion), archives, suppression, filtre Conflits.

**2026-10-07**
- Dérogations FBI : une carte par match, lecture complète et ménagée (détail seulement si nouveau ou modifié).
- Worker FBI local avec session persistante ; dérogations et calendrier planifiés chaque jour.
- e-Marque : joueurs adverses jamais rattachés à un licencié du club.
- Migration : sécurité (en-têtes, scripts étrangers bloqués par une CSP à nonce, jeton en fragment), filtres de matchs côté serveur, réglages via l'API.

**2026-10-06 et avant**
- FBI : file de jobs, pause globale, proxy configurable, diagnostics de connexion.
- e-Marque : récupération déterministe, contrôle qualité, suivi et relance.
- Espace public : lien personnel par email, accueil personnel, demandes de dérogation, classements FFBB.

---

## 11. Tenir ce document à jour

- **Nouvelle route API** : `npm run docs:routes` dans `ball-manager-back` (régénère `docs/API_ROUTES.md` et liste les écarts code/contrat), puis régénérer les types du site (`scripts/generate-api-types.ts`).
- **Nouvelle page ou fonctionnalité** : ajouter une ligne en §3 et §4, une entrée datée en §10.
- **Fin d'un chantier, décision, reste à faire** : [`SUIVI.md`](SUIVI.md), et celui des autres dépôts touchés.
- **Constat ou dette** : §8 puis §9 (feuille de route) ; pour la migration front → back, `docs/migration/`.
- Ne jamais écrire de secret, d'adresse email ou de donnée de licencié dans ces documents : **le dépôt du site est public** ; ceux de l'API et de l'app sont privés.
