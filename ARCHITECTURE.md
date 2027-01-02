# Architecture — Plateforme SaaS multi-clubs (basket)

> **MULTI-TENANT SAAS.** Ce document décrit l'architecture FONCTIONNELLE
> (modules, flux FFBB, modèle de données métier) qui s'applique À CHAQUE
> CLUB de la plateforme — ce n'est plus une application développée pour un
> seul club. SC Sète Basket (identifiant FFBB `OCC0034008`) est le
> **tenant pilote**, pas une hypothèse câblée dans le code.
>
> Pour le modèle multi-tenant lui-même (isolation, `clubs`,
> `club_memberships`, RLS, routes `/c/{slug}/...`, `/platform`, jobs
> multi-club, onboarding d'un nouveau club) : voir
> **[`docs/MULTI_TENANCY.md`](./docs/MULTI_TENANCY.md)**, qui fait autorité
> sur ces sujets. Toute mention ci-dessous de "le club" désigne UN club
> parmi d'autres sur la plateforme, jamais un singleton.
>
> Règle de développement (voir aussi `docs/MULTI_TENANCY.md`) : **toute
> nouvelle fonctionnalité métier doit être conçue tenant-aware dès le
> départ** (paramétrée par `clubId`, jamais un club implicite global).
>
> **IMPORTANT — lire avant tout ce qui suit.** Ce repository (ball-manager-web) est
> désormais le **frontend web uniquement** de la plateforme. Toute la
> logique métier décrite plus bas comme vivant dans "Next.js" (synchro
> FFBB, connexion FBI, parsing e-Marque, jobs, cron, service role,
> `supabase/migrations`) a été déplacée vers un backend séparé,
> **[ball-manager-back](https://github.com/anisfut1/ball-manager-back)** —
> voir `docs/MIGRATION_TO_API.md` pour l'audit complet. Ce document
> décrit encore le MODÈLE FONCTIONNEL/PRODUIT (modules, données, règles
> métier), qui reste valide ; les sections décrivant explicitement Next.js
> comme propriétaire de la synchronisation/des cron/de la service role
> (§1 tableau stack, §3, §7 dernier point, §8.3, §13, §14, §15) sont
> annotées ci-dessous pour rediriger vers ball-manager-back. Toute
> fonctionnalité métier NOUVELLE (dérogations, tables de marque, moteur de
> recommandation...) doit désormais être implémentée côté ball-manager-back
> et exposée via son API REST — jamais réimplémentée dans ce frontend
> (§58 de la demande de migration : "ball-manager-web ne doit plus savoir COMMENT").

## Sommaire

1. [Architecture générale](#1-architecture-générale)
2. [Modules fonctionnels](#2-modules-fonctionnels)
3. [Flux FFBB ↔ application](#3-flux-ffbb--application)
4. [Modèle de données — principes](#4-modèle-de-données--principes)
5. [Tables PostgreSQL principales](#5-tables-postgresql-principales)
6. [Relations entre les tables](#6-relations-entre-les-tables)
7. [Authentification et permissions](#7-authentification-et-permissions)
8. [Stratégie de synchronisation FFBB](#8-stratégie-de-synchronisation-ffbb)
9. [Détection des changements de matchs](#9-détection-des-changements-de-matchs)
10. [Calcul des disponibilités](#10-calcul-des-disponibilités)
11. [Moteur de recommandation des tables](#11-moteur-de-recommandation-des-tables)
12. [Gestion des conflits](#12-gestion-des-conflits)
13. [Organisation du projet Next.js](#13-organisation-du-projet-nextjs)
14. [Tâches cron / workers](#14-tâches-cron--workers)
15. [Points techniques à sécuriser dès le début](#15-points-techniques-à-sécuriser-dès-le-début)
16. [Découpage en phases de développement](#16-découpage-en-phases-de-développement)
17. [Page d'accueil publique](#17-page-daccueil-publique)
18. [Écrans des familles](#18-écrans-des-familles-refonte-plan-38)

---

## 1. Architecture générale

```mermaid
flowchart LR
    FFBB[("FFBB\n(source de vérité)")] -->|scraping / API| SYNC[Service de synchronisation\n(job planifié)]
    SYNC -->|UPSERT idempotent| DB[(PostgreSQL / Supabase)]
    DB --> APP[Application Next.js\n(mobile-first, PWA)]
    APP -->|Auth| AUTH[Supabase Auth]
    APP --> USERS[Utilisateurs :\nadmin, correspondant,\nresponsable tables,\ncoach, joueur, parent]
    SYNC -.->|historique + logs| DB
```

**Choix de stack — mis à jour après la migration vers ball-manager-back (voir `docs/MIGRATION_TO_API.md`).**

| Brique | Choix | Justification |
|---|---|---|
| Frontend | **Next.js (App Router) + TypeScript**, repository ball-manager-web | SSR pour le mobile-first, écosystème mûr. **N'est plus le backend** : aucune logique métier, aucun accès direct à Supabase pour une donnée métier. |
| Backend | **ball-manager-back** (Hono/TypeScript, conteneur Railway), repository séparé | Source de vérité de toute la logique métier (FFBB, FBI, e-Marque, jobs, cron) — voir son propre `ARCHITECTURE.md`. |
| Base de données | **PostgreSQL via Supabase** | Relationnel adapté au modèle (matchs, licenciés, affectations), RLS native pour les permissions, pas d'infra à gérer. Migrations possédées par ball-manager-back. |
| Auth | **Supabase Auth** | Utilisée directement par ball-manager-web pour la session utilisateur ; ball-manager-back valide le JWT à chaque requête. |
| Hébergement | **Vercel** (site), **Railway** (API, depuis le 24/12/2026) | Tâches planifiées lancées par l'API elle-même, GitHub Actions en secours. |
| Synchronisation FFBB | **ball-manager-back**, déclenchée par l'horloge de l'API | Voir `docs/JOBS.md` côté ball-manager-back. Pas de queue/broker (Redis, SQS...) : la volumétrie d'un seul club ne le justifie pas. |
| PWA | **next-pwa ou Web App Manifest natif** | Ajout léger, pas de dépendance lourde type React Native tant que le besoin n'est pas prouvé. |

**Ajustements proposés par rapport à l'énoncé :**

- Pas de queue de messages (BullMQ, SQS...) au départ : un run de sync = un job séquentiel, quelques secondes/minutes, largement dans les limites d'un serveur. On introduira une queue seulement si le volume de clubs/compétitions suivis explose (non prévu ici : un seul club).
- Pas de microservices. Le "service de synchronisation" est un module Node isolé (`/lib/ffbb`) appelé par une route API interne, pas un service déployé séparément. Cela reste évolutif : si un jour on veut l'extraire (Supabase Edge Function, worker séparé), l'isolation du code le permet déjà.
- Recommandation forte : **isoler le code d'accès FFBB derrière une interface `FFBBProvider`** (détaillé en §8) pour ne jamais coupler la logique métier au format brut de l'API/scraping FFBB.

---

## 2. Modules fonctionnels

| # | Module | Résumé |
|---|---|---|
| 1 | **Matchs** | Vue des matchs synchronisés FFBB (dont "Ce week-end"), filtres, historique des modifications. |
| 2 | **Dérogations** | Workflow de demande de changement de date/heure d'un match, avec rapprochement automatique lors d'une synchro FFBB. |
| 3 | **Tables de marque** | Affectation de licenciés aux postes (chrono, marque, e-Marque, responsable salle), historique par licencié. |
| 4 | **Affectation intelligente** | Moteur de recommandation basé sur disponibilité, charge, compétences, buffers temporels. |
| 5 | **Conflits automatiques** | Détection en cascade des conflits générés par un changement FFBB (match déplacé vs. table déjà affectée). |
| 6 | **Utilisateurs & rôles** | Multi-rôles par utilisateur, portée par équipe pour les coachs, rattachement parent/enfant. |
| 7 | **Licenciés** | Référentiel personne distinct du compte utilisateur (un licencié peut ne jamais se connecter). |
| 8 | **Synchronisation FFBB** | Moteur d'ingestion idempotent, logs, détection de changements, couche d'abstraction `FFBBProvider`. |

Ces 8 modules correspondent à 8 "domaines" de code (voir §13) et peuvent avancer indépendamment une fois le socle (Phase 0-2) posé.

> **Module 3 "Tables de marque" implémenté (2026-09-28)** — V1 volontairement
> plus étroit que la description ci-dessus : 3 rôles (marqueur,
> chronométreur, délégué de club), moteur de suggestion EXPLICABLE mais
> **jamais auto-affectant** ("le logiciel suggère, le responsable
> décide"), aucun buffer de trajet ni compétence par rôle pour l'instant
> (architecturé pour, pas construit). Logique métier entièrement dans
> ball-manager-back (`modules/tables/`, voir son `docs/TABLE_ASSIGNMENTS.md`) ;
> ce repository ne fait qu'appeler `GET/PUT/DELETE
> /v1/clubs/:clubId/(matches/:matchId/)table-assignments...` — voir
> `/c/{slug}/tables` (`src/app/c/[clubSlug]/tables/page.tsx`,
> `src/features/tables/`).

---

## 3. Flux FFBB ↔ application

> **Note post-migration** : le diagramme et le flux ci-dessous décrivent la
> logique FONCTIONNELLE — l'implémentation réelle (`/api/sync/ffbb`,
> `FFBBProvider`, écriture en base) vit désormais entièrement dans
> ball-manager-back (`integrations/ffbb/`), pas dans ce repository. ball-manager-web lit
> le résultat via `GET /v1/clubs/:clubId/matches` et
> `GET /v1/clubs/:clubId/sync-runs`.

```mermaid
sequenceDiagram
    participant Cron as Horloge de l'API
    participant API as /api/sync/ffbb
    participant Provider as FFBBProvider
    participant FFBB as FFBB (site/API)
    participant DB as PostgreSQL
    participant Diff as Moteur de diff
    participant Notif as Notifications

    Cron->>API: déclenchement planifié (15 min)
    API->>Provider: getClubData(OCC0034008)
    Provider->>FFBB: requêtes (équipes, compétitions, matchs)
    FFBB-->>Provider: données brutes
    Provider-->>API: DTO normalisés (format interne stable)
    API->>DB: lecture état actuel (matches existants)
    API->>Diff: comparaison ancien vs nouveau
    Diff-->>API: liste des changements détectés
    API->>DB: UPSERT matches + INSERT match_change_history
    API->>DB: INSERT sync_runs (statut, stats, erreurs)
    API->>Notif: si changement impactant (horaire, salle, date) → alerte
    Notif-->>API: (déclenche aussi vérif dérogations en cours, §9)
```

**Principe non négociable :** l'écriture issue de la synchro touche **uniquement** les colonnes "FFBB" des tables concernées. Les données métier internes (table de marque, commentaires, affectations...) vivent dans des tables séparées, jamais dans le chemin d'écriture du sync. C'est une garantie structurelle, pas seulement une règle de code (voir §4-5).

---

## 4. Modèle de données — principes

Deux familles de tables, strictement séparées physiquement :

- **Tables "FFBB"** (`matches`, `competitions`, `pools`, `ffbb_team_engagements`, `match_change_history`, `sync_runs`) : uniquement écrites par le service de synchronisation. Une donnée FFBB a toujours un `ffbb_*_id` externe stable qui sert de clé d'UPSERT.
- **Tables "métier club"** (`match_operational`, `derogations`, `table_assignments`, `licencies`, `availabilities`, `user_roles`, ...) : écrites par les utilisateurs via l'application, jamais par le job de sync.

La jointure entre les deux mondes se fait par clé étrangère vers `matches.id` (identifiant interne, stable, jamais recréé). Ainsi une resynchronisation ne peut **jamais** supprimer ou écraser une ligne `match_operational`, `derogations` ou `table_assignments`, même si tout le reste du match a changé côté FFBB (horaire, salle, adversaire).

Autre principe clé : **on ne garde jamais un `match_id` qui change**. Le sync fait un `UPSERT ... ON CONFLICT (ffbb_match_id) DO UPDATE`, donc l'`id` interne UUID d'un match donné est stable pour toute sa vie, même si sa date/heure/salle changent 10 fois.

---

## 5. Tables PostgreSQL principales

### 5.1 Référentiel club / compétitions (couche FFBB)

```
club
  id, name, ffbb_club_id (unique), created_at

competitions
  id, ffbb_competition_id (unique), name, category, season

pools                                  -- poules
  id, competition_id (fk), ffbb_pool_id (unique), name

teams                                  -- équipes internes du club
  id, club_id (fk), name, category      -- ex: "SM2", "U13F"

ffbb_team_engagements                  -- lien équipe interne <-> engagement FFBB
  id, team_id (fk teams), competition_id (fk), pool_id (fk),
  ffbb_engagement_id (unique), season

venues                                 -- salles (référentiel normalisé, optionnel)
  id, name, address, ffbb_venue_id (nullable)
```

### 5.2 Matchs (couche FFBB — écriture exclusive du sync)

```
matches
  id (uuid, pk)
  ffbb_match_id (text, unique, stable)   -- clé d'upsert
  team_id (fk teams)
  competition_id (fk competitions)
  pool_id (fk pools)
  journee (text/int)
  match_datetime (timestamptz)
  is_home (bool)
  opponent_name (text)
  opponent_ffbb_id (text, nullable)
  venue_id (fk venues, nullable)
  venue_raw_label (text)                 -- libellé brut FFBB si non résolu en venue_id
  score_home (int, nullable)
  score_away (int, nullable)
  status (enum: scheduled, played, postponed, cancelled, forfeit)
  raw_ffbb_payload (jsonb)               -- filet de sécurité / debug
  ffbb_last_seen_at (timestamptz)
  created_at, updated_at

match_change_history                    -- historique des modifications FFBB
  id, match_id (fk matches), sync_run_id (fk sync_runs)
  field_name (text)                      -- ex: "match_datetime", "venue_id"
  old_value (text), new_value (text)
  detected_at (timestamptz)

sync_runs
  id, started_at, finished_at
  status (enum: success, partial, error)
  stats (jsonb)                          -- {created, updated, unchanged, errors}
  error_log (text, nullable)
```

### 5.3 Couche métier club — matchs

```
match_operational                       -- 1-1 avec matches, jamais touché par le sync
  match_id (fk matches, pk)
  table_status (enum: not_needed, to_organize, proposed, confirmed, incomplete)
  correspondent_notes (text)
  created_at, updated_at
```

### 5.4 Dérogations

```
derogations
  id, match_id (fk matches)
  requested_by_licencie_id (fk licencies)
  status (enum: BROUILLON, A_TRAITER, CONTACT_ADVERSAIRE, ACCORD_ADVERSAIRE,
                DEMANDE_FFBB_EN_COURS, VALIDEE, VALIDEE_FFBB, REFUSEE, ANNULEE)
  reason (text)
  original_datetime (timestamptz)        -- snapshot au moment de la demande
  comment (text)
  created_at, updated_at

derogation_proposals                     -- une ou plusieurs propositions
  id, derogation_id (fk), proposed_datetime (timestamptz), comment, rank (int)

derogation_status_history
  id, derogation_id (fk), old_status, new_status,
  changed_by_user_id (fk), changed_at, comment
```

### 5.5 Licenciés, utilisateurs, rôles

```
licencies                                -- personne, existe indépendamment d'un compte
  id, first_name, last_name, birth_date, license_number (nullable),
  email (nullable), phone (nullable), active (bool), club_id (fk)

licencie_teams                           -- m2m, avec rôle contextuel
  licencie_id (fk), team_id (fk), role (enum: player, coach)

licencie_skills
  licencie_id (fk), skill_code (enum: chrono, marque, e_marque, responsable_salle),
  level (enum: debutant, confirme)

profiles                                 -- extension de auth.users (Supabase)
  user_id (pk, fk auth.users), licencie_id (fk licencies, nullable), display_name

user_roles
  id, user_id (fk), role (enum: super_admin, correspondant_club,
                                responsable_tables, coach, joueur, parent),
  scope_team_id (fk teams, nullable)      -- ex: coach limité à ses équipes

parent_child_links
  parent_user_id (fk), licencie_id (fk)   -- enfant rattaché
```

### 5.6 Tables de marque

```
table_positions                          -- postes configurables
  id, code (text, unique), label, requires_skill (bool), min_age (int, nullable)

table_assignments
  id, match_id (fk matches), position_id (fk table_positions)
  licencie_id (fk licencies, nullable)
  status (enum: proposed, confirmed, declined, absent, completed)
  source (enum: manual, auto_suggested)
  proposed_at, confirmed_at

availabilities
  id, licencie_id (fk)
  kind (enum: recurring, exception)
  day_of_week (int, nullable)             -- si recurring
  specific_date (date, nullable)          -- si exception
  start_time, end_time
  is_available (bool)                     -- false = indisponibilité déclarée
  reason (text, nullable)

buffer_config                            -- paramétrage des marges temps
  id, context (enum: home, away), minutes_before, minutes_after

table_assignment_conflicts
  id, assignment_id (fk table_assignments)
  conflict_type (enum: own_match_overlap, unavailable, double_booking)
  detected_at, resolved_at (nullable), resolution (text, nullable)
```

---

## 6. Relations entre les tables

```mermaid
erDiagram
    CLUB ||--o{ TEAMS : possede
    CLUB ||--o{ LICENCIES : possede
    COMPETITIONS ||--o{ POOLS : contient
    TEAMS ||--o{ FFBB_TEAM_ENGAGEMENTS : engage
    POOLS ||--o{ FFBB_TEAM_ENGAGEMENTS : regroupe
    TEAMS ||--o{ MATCHES : joue
    COMPETITIONS ||--o{ MATCHES : cadre
    POOLS ||--o{ MATCHES : cadre
    VENUES ||--o{ MATCHES : accueille
    MATCHES ||--o| MATCH_OPERATIONAL : "1-1"
    MATCHES ||--o{ MATCH_CHANGE_HISTORY : historise
    MATCHES ||--o{ DEROGATIONS : concerne
    DEROGATIONS ||--o{ DEROGATION_PROPOSALS : propose
    DEROGATIONS ||--o{ DEROGATION_STATUS_HISTORY : trace
    MATCHES ||--o{ TABLE_ASSIGNMENTS : necessite
    TABLE_POSITIONS ||--o{ TABLE_ASSIGNMENTS : definit
    LICENCIES ||--o{ TABLE_ASSIGNMENTS : occupe
    LICENCIES ||--o{ LICENCIE_TEAMS : appartient
    TEAMS ||--o{ LICENCIE_TEAMS : regroupe
    LICENCIES ||--o{ LICENCIE_SKILLS : possede
    LICENCIES ||--o{ AVAILABILITIES : declare
    LICENCIES ||--o| PROFILES : "lie a"
    PROFILES ||--o{ USER_ROLES : porte
    PROFILES ||--o{ PARENT_CHILD_LINKS : parent_de
    LICENCIES ||--o{ PARENT_CHILD_LINKS : enfant
    TABLE_ASSIGNMENTS ||--o{ TABLE_ASSIGNMENT_CONFLICTS : declenche
```

---

## 7. Authentification et permissions

- **Auth** : Supabase Auth (email/mot de passe + magic link). Pas besoin d'OAuth externe pour une petite structure — évite de la complexité inutile.
- **Multi-rôles** : `user_roles` est une table m2m (`user_id`, `role`), pas un champ unique sur `profiles`. Un compte peut être `coach` + `parent`, par exemple.
- **Portée (scope)** : le rôle `coach` porte un `scope_team_id` optionnel pour limiter son accès à ses équipes. `super_admin` et `correspondant_club` n'ont pas de scope (accès global).
- **RLS (Row Level Security) PostgreSQL** comme mécanisme d'autorisation principal, pas seulement la logique applicative :
  - `super_admin` : accès total.
  - `correspondant_club` : lecture/écriture sur `matches` (lecture seule, c'est le sync qui écrit), `match_operational`, `derogations`, `match_change_history`.
  - `responsable_tables` : lecture/écriture sur `table_assignments`, `availabilities` (lecture), `licencie_skills`, stats.
  - `coach` : lecture sur les matchs de ses équipes (`scope_team_id`), création de `derogations` pour ses équipes.
  - `joueur` : lecture de ses propres matchs/affectations, écriture sur ses propres `availabilities`.
  - `parent` : mêmes droits que `joueur`, mais pour les licenciés listés dans `parent_child_links`.
- **Service role key** (Supabase) — n'existe plus du tout dans ball-manager-web (voir `docs/MIGRATION_TO_API.md`, §30/§31 de la demande de migration). Utilisée **uniquement** par ball-manager-back (job de sync, routes cron internes), jamais exposée à ce frontend.
- Un licencié peut exister **sans compte** (`licencies.id` sans `profiles` associé) — c'est la norme pour beaucoup de joueurs, notamment jeunes. Le rattachement à un compte se fait plus tard (auto-inscription avec validation, ou création manuelle par l'admin).

---

## 8. Stratégie de synchronisation FFBB

### 8.1 Couche d'abstraction `FFBBProvider`

```
interface FFBBProvider {
  getClubTeams(clubFfbbId: string): Promise<RawTeamEngagement[]>
  getMatchesForEngagement(engagementId: string): Promise<RawMatch[]>
  getMatchDetails(matchFfbbId: string): Promise<RawMatch>
}
```

- Une seule implémentation concrète au départ (`FFBBHttpProvider` ou `FFBBScrapingProvider`, selon ce que l'accès réel permet).
- Le reste de l'application ne connaît **que** le DTO normalisé (`NormalizedMatch`, `NormalizedTeamEngagement`), jamais le format brut FFBB.
- Si la source FFBB change de structure (API interne modifiée, scraping cassé), seul le `Provider` est réécrit — aucun impact sur le schéma DB ni sur les composants UI.
- `raw_ffbb_payload` (jsonb) est conservé sur chaque match pour absorber les champs non encore mappés et faciliter le débogage/évolution du mapping sans perte de données.

### 8.2 Idempotence

- Clé d'upsert : `ffbb_match_id` (identifiant externe stable fourni par FFBB pour une rencontre).
- `INSERT ... ON CONFLICT (ffbb_match_id) DO UPDATE SET ... WHERE matches.<champ> IS DISTINCT FROM EXCLUDED.<champ>` pour ne toucher `updated_at` que si une valeur a réellement changé.
- Un run de sync peut être rejoué sans effet de bord (recréer les mêmes matchs, dupliquer l'historique).

### 8.3 Cadence et déclenchement

> Implémenté côté ball-manager-back (`GET /internal/cron/ffbb`, voir son
> `docs/FFBB.md`/`docs/JOBS.md`) — plus dans ce repository.

- L'horloge de l'API déclenche la synchronisation toutes les 15 minutes, sauf la nuit.
- Chaque run crée une ligne `sync_runs` avec statut et stats (créés / mis à jour / inchangés / erreurs), consultable via `GET /v1/clubs/:clubId/integrations/sync-runs` sur `/c/{slug}/admin/integrations` (« Connexions »).
- Bouton « Mettre à jour maintenant » (`/c/{slug}/admin/integrations`, ligne FFBB) réservé à `club_admin` pour le debug — appelle `POST /v1/clubs/:clubId/integrations/ffbb/sync`, ce n'est pas un import manuel de données, juste un déclenchement anticipé du même pipeline automatique.

---

## 9. Détection des changements de matchs

Pour chaque match retourné par le provider, comparaison champ par champ avec la ligne existante (`match_datetime`, `venue_id`/`venue_raw_label`, `opponent_name`, `score_home`, `score_away`, `status`) :

1. Si le match n'existe pas → `INSERT`, pas d'entrée d'historique (c'est une création, pas un changement).
2. Si un champ suivi diffère → `UPDATE` + `INSERT match_change_history` (un enregistrement par champ modifié).
3. La **nouvelle valeur devient la valeur active** immédiatement (colonnes de `matches`) ; l'ancienne valeur reste consultable dans `match_change_history`.
4. Après écriture, déclenchement de deux vérifications en cascade dans le même run :
   - **Rapprochement dérogation** (§9.1) si `match_datetime` ou `venue_id` a changé et qu'une dérogation est `ACCORD_ADVERSAIRE` ou `DEMANDE_FFBB_EN_COURS` pour ce match.
   - **Recalcul de conflits** (§12) sur les `table_assignments` liées à ce match.

### 9.1 Rapprochement automatique dérogation ↔ changement FFBB

Quand un changement de `match_datetime` est détecté sur un match ayant une dérogation active (statut ∈ {ACCORD_ADVERSAIRE, DEMANDE_FFBB_EN_COURS}) :

- Comparer la nouvelle valeur FFBB à chaque `derogation_proposals.proposed_datetime` de la dérogation (tolérance de quelques minutes).
- Si correspondance → la dérogation passe automatiquement en `VALIDEE_FFBB` (ou en proposition à valider par le correspondant club, configurable — recommandé : auto-transition + notification, plutôt que validation manuelle, car c'est un fait constaté, pas une décision).
- Si pas de correspondance mais dérogation active sur ce match → alerte "changement FFBB inattendu sur un match en dérogation", à traiter manuellement.
- Toute transition automatique est tracée dans `derogation_status_history` avec `changed_by_user_id = NULL` et un commentaire système explicite ("Rapprochement automatique avec la synchro FFBB du run #123").

---

## 10. Calcul des disponibilités

Un licencié est **disponible** pour un créneau donné (poste de table à un match) si, à la conjonction de :

1. **Disponibilité déclarée** (`availabilities`) : pas d'indisponibilité (`is_available = false`) couvrant le créneau ; si des créneaux récurrents positifs existent, ils doivent couvrir le créneau (sinon disponibilité "par défaut" = disponible, sauf configuration contraire).
2. **Absence de conflit avec son propre match** : si le licencié est `player` ou `coach` d'une équipe qui a un match ce jour-là, calculer une fenêtre d'indisponibilité autour de ce match :
   - `indispo_debut = match_datetime - buffer_before`
   - `indispo_fin = match_datetime + duree_estimee_match + buffer_after`
   - `buffer_before` / `buffer_after` viennent de `buffer_config`, sélectionné selon `is_home`/`is_away` **du match du licencié lui-même** (pas du match pour lequel on cherche une table).
3. **Absence de double affectation** : le licencié n'est pas déjà `confirmed`/`proposed` sur une autre table qui chevauche le créneau (en tenant compte du temps de trajet entre salles si elles diffèrent — non implémenté en V1, prévu en évolution, voir §16).
4. **Compatibilité d'âge / compétence** avec le poste (`table_positions.min_age`, `requires_skill` vs `licencie_skills`).

Ce calcul est fait **à la demande** (à l'affichage de la vue "proposer les personnes disponibles"), pas en tâche de fond en continu — plus simple, toujours à jour, coût de calcul négligeable à l'échelle d'un club.

---

## 11. Moteur de recommandation des tables

Flux : le responsable ouvre un match à domicile → clique "Proposer les personnes disponibles" pour un poste donné → le moteur :

1. Récupère tous les licenciés actifs ayant la compétence requise pour le poste (`licencie_skills`).
2. Filtre ceux qui sont **disponibles** au sens du §10 (buffers inclus).
3. Exclut ceux déjà affectés ce même jour à un autre poste incompatible en horaire.
4. Trie les candidats restants par **nombre de tables déjà réalisées** (`table_assignments.status = completed`) croissant — priorité à ceux qui en ont fait le moins, pour équilibrer la charge (cf. besoin "Samy : 5 prévues / 4 réalisées").
5. Retourne une liste ordonnée de suggestions (ex. top 5) affichée au responsable.

**Le moteur ne fait que proposer.** Aucune écriture en base tant que le responsable n'a pas cliqué sur "Valider" un candidat pour un poste — à ce moment seulement, une ligne `table_assignments` est créée/mise à jour avec `source = auto_suggested`, `status = proposed` (puis `confirmed` après confirmation du licencié le cas échéant, selon le workflow choisi en Phase 5-6).

Implémentation : une fonction pure (`suggestAssignees(matchId, positionId): Candidate[]`) côté serveur, testable unitairement sans dépendre de l'UI — c'est la base qui permettra d'affiner les critères (trajet, préférences...) sans casser le contrat.

---

## 12. Gestion des conflits

Déclenchement : après toute synchro FFBB qui modifie `match_datetime`, `is_home`, ou `venue_id` d'un match (§9), et aussi en cas de modification manuelle d'une `availability`.

Algorithme (par match modifié) :

1. Trouver tous les licenciés qui jouent/coachent ce match (`licencie_teams` × `team_id` du match).
2. Pour chacun, récupérer ses `table_assignments` actives (`proposed`/`confirmed`) sur **d'autres** matchs, dans une fenêtre de temps large (même journée a minima).
3. Recalculer la disponibilité (§10) de ce licencié pour chacune de ces affectations avec les **nouvelles** données du match.
4. Si le licencié n'est plus disponible → créer une ligne `table_assignment_conflicts` (`conflict_type = own_match_overlap`), et déclencher immédiatement le moteur de recommandation (§11) pour trouver des remplaçants sur ce poste, en excluant le licencié en conflit.
5. Afficher une alerte consolidée dans l'écran "Suivi FFBB" / notifications du responsable tables : *"CONFLIT TABLE — [Licencié] ne semble plus disponible pour [Match/Poste]. Suggestions : 1. ... 2. ... 3. ..."*.
6. Le conflit reste ouvert (`resolved_at IS NULL`) tant qu'un humain n'a pas réaffecté ou explicitement ignoré l'alerte.

Ce module réutilise entièrement §10 et §11 — aucune logique dupliquée, seulement un déclencheur supplémentaire (post-sync) et une table de suivi des alertes.

---

## 13. Organisation du projet

> **Obsolète depuis la migration vers ball-manager-back** (voir
> `docs/MIGRATION_TO_API.md`) : `/lib/ffbb`, `/lib/domain`,
> `/api/internal/*` et `/supabase/migrations` n'existent plus dans ball-manager-web —
> ce contenu vit désormais dans ball-manager-back (voir son propre
> `ARCHITECTURE.md`, §"Organisation"). Pour l'organisation RÉELLE et
> actuelle de ce repository, voir `README.md` §"Organisation du code".
> Les modules fonctionnels non encore implémentés (dérogations, tables de
> marque, moteur de recommandation, conflits) seront, le jour de leur
> développement, ajoutés côté ball-manager-back (routes `/v1/...` + tables)
> et consommés par ball-manager-web via `src/lib/api/`, jamais réimplémentés ici.

---

## 14. Tâches cron / workers

> **Mise à jour majeure — toutes les tâches cron/jobs décrites ci-dessous
> vivent désormais exclusivement dans ball-manager-back**, jamais dans ball-manager-web
> (voir `docs/MIGRATION_TO_API.md`). `docs/archive/FBI_WORKER.md` (ce repository)
> est obsolète — l'architecture réelle (horloge de l'API sur Railway, workflow
> GitHub et ordinateur du club pour FBI) est documentée dans
> `docs/JOBS.md`/`docs/FBI.md` côté ball-manager-back.

| Tâche | Fréquence | Déclencheur (côté ball-manager-back) |
|---|---|---|
| Synchronisation FFBB (matchs, scores, statuts) | Toutes les 15 min, sauf la nuit | Horloge de l'API, ou ordinateur du club quand il tourne |
| Tâches FBI (dérogations, calendrier, licences) | En continu si l'ordinateur du club tourne ; sinon 5 à 13 h entre deux passages | Ordinateur du club, workflow GitHub |
| Lecture des feuilles e-Marque reçues | Toutes les 10 min | Horloge de l'API |
| Recalcul de conflits (module non encore développé) | Événementiel | À concevoir côté ball-manager-back le jour de l'implémentation |

Depuis le 24/12/2026, ball-manager-back tourne sur Railway et lance lui-même
ces tâches, sauf celles de FBI (GitHub Actions et ordinateur du club). Les
fréquences à jour sont dans `docs/FONCTIONNALITES.md` §5 — voir aussi
`docs/JOBS.md` et `docs/FBI.md` (client navigateur Playwright serverless,
`@sparticuz/chromium`) côté ball-manager-back pour le détail technique.

---

## 15. Points techniques à sécuriser dès le début

> Les deux premiers points ci-dessous concernent désormais ball-manager-back
> (voir son `docs/DEPLOYMENT.md`/`docs/AUTH.md`), pas ball-manager-web — conservés ici
> pour mémoire de la conception originale.

- **Secret de déclenchement du cron** (`CRON_SECRET`, côté ball-manager-back) : les routes `/internal/cron/*` vérifient `Authorization: Bearer <CRON_SECRET>` pour ne pas être appelables publiquement.
- **Service role key Supabase** (côté ball-manager-back uniquement) : en variable d'environnement serveur, jamais dans un bundle client, jamais loguée — n'existe plus du tout dans ball-manager-web (voir `docs/MIGRATION_TO_API.md`).
- **RLS activé sur toutes les tables dès la première migration** — ne jamais développer avec RLS désactivé "temporairement", car c'est le mécanisme de sécurité principal.
- **Données personnelles de mineurs** (beaucoup de licenciés seront mineurs) : minimiser les champs collectés, prévoir une politique de rétention, restreindre l'accès aux coordonnées (téléphone/email) au strict nécessaire (RGPD).
- **Idempotence stricte du sync** : ne jamais faire de `DELETE` puis `INSERT` sur les matchs — uniquement `UPSERT` — pour ne jamais perdre les FK vers `derogations`/`table_assignments`.
- **Traçabilité des transitions automatiques** (rapprochement dérogation, résolution de conflit) : toujours horodater et distinguer "changement système" vs "changement humain" dans les tables d'historique.
- **Dépendance FFBB fragile** : le provider doit logguer explicitement les échecs (changement de format non reconnu) plutôt que d'échouer silencieusement ou de corrompre des données ; alerter le correspondant club en cas d'échec de sync répété.
- **Fuseaux horaires** : stocker les dates en `timestamptz`, afficher en heure locale Europe/Paris — piège classique avec les matchs du soir/week-end.
- **Validation des rôles côté serveur**, pas seulement côté UI (les policies RLS sont le filet de sécurité ultime, l'UI n'est qu'un confort).

---

## 16. Découpage en phases de développement

**Phase 0 — Socle technique**
Repo Next.js + TypeScript, projet Supabase, schéma initial (club, teams, matches, sync_runs), déploiement Vercel, RLS de base, CI minimale.

**Phase 1 — Synchronisation FFBB en lecture seule (MVP)**
`FFBBProvider` (implémentation réelle à valider selon l'accès disponible à FFBB), UPSERT idempotent des matchs, cron de synchro, vue "Ce week-end" avec filtres (samedi/dimanche/domicile/extérieur/équipe). Pas encore d'auth avancée ni d'écriture métier.

**Phase 2 — Historique et détection de changement**
`match_change_history`, affichage des modifications sur la fiche match, écran "Suivi FFBB" (statut des runs, erreurs).

**Phase 3 — Utilisateurs, rôles, licenciés**
Auth Supabase, `profiles`, `user_roles`, `licencies`, `licencie_teams`, gestion admin des comptes et rattachements parent/enfant.

**Phase 4 — Dérogations**
Workflow complet, propositions multiples, rapprochement automatique avec la synchro FFBB (§9.1).

**Phase 5 — Tables de marque (gestion manuelle)**
`table_positions`, `table_assignments` en affectation manuelle, historique par licencié (prévues/réalisées/absences), écrans de stats.

**Phase 6 — Disponibilités et moteur de recommandation**
`availabilities`, `buffer_config`, moteur `suggestAssignees` (§11), bouton "Proposer les personnes disponibles".

**Phase 7 — Conflits automatiques**
Détection en cascade post-sync (§12), alertes, suggestions de remplacement.

**Phase 8 — Finitions produit**
PWA (installation mobile), notifications (push ou email), classements FFBB si pertinent, polish UI/UX, tableau de bord global.

Chaque phase est livrable et utile seule (ex. la Phase 1 seule remplace déjà un usage manuel du calendrier FFBB), ce qui permet d'avancer feature par feature sans dépendre d'un "big bang" final.

---

## 17. Page d'accueil publique

`/` a trois réponses, décidées dans `src/app/page.tsx` :

| Visiteur | Réponse |
|---|---|
| Connecté | `ConnectedHome` (`src/app/connected-home.tsx`) : son espace, ou le choix du club |
| Licencié déjà reconnu ici (cookie `bm-home-club`), club encore actif | Redirection vers `/public/{club}/accueil` |
| Les autres | `Landing` (`src/features/landing/`) |

- **Accès.** `src/proxy.ts` ouvre `/` **à l'identique**. L'ajouter à `PUBLIC_PATHS`, comparé au début de l'adresse, ouvrirait tout le site.
- **`bm-home-club`** : l'identifiant public du club (celui de son adresse), jamais un jeton ni un droit. Posé et effacé par `known-cookie.ts` ; la page du club revérifie tout.
- **Clubs.** `GET /v1/public/clubs`, 2,5 secondes au plus : au-delà ou en panne, la page s'affiche sans la liste. Le club de démonstration est retiré. La recherche se fait dans le navigateur, sans appel.
- **Pas de `loading.tsx` à la racine** : il cacherait la page tant que le JavaScript n'est pas là. L'écran de chargement reste pour les personnes connectées, par `Suspense`.
- **Logo animé.** `logo-motion.ts` calcule l'image à chaque instant, sans DOM, donc testable ; `AnimatedLogo.tsx` l'applique au SVG. Le serveur envoie le logo terminé, montré après 3 secondes même sans JavaScript. L'app a sa propre version, une image animée faite des mêmes tracés ([sa documentation](https://github.com/anisfut1/ball-manager-app/blob/main/docs/MOBILE_ARCHITECTURE.md)).
- **Google.** `/` est en tête du plan du site ; `/login` est en `noindex`.
- **Direction artistique** : [`MASTER.md`](design-system/scsb/MASTER.md), §3.

## 18. Écrans des familles (refonte, plan 38)

| Brique | Où | Rôle |
|---|---|---|
| `DayList`, `TimeMark`, `groupByDay` | `src/features/days/` | Toute liste datée : une carte, jour par jour (accueil, agenda, planning) |
| `buildEntries`, `nextMatchEntry` | `src/features/public-home/home-entries.ts` | Réunit l'agenda, les actions et les postes de table : une entrée par match ou par séance, clé `M:<id>` ou `T:<id>`. Une action absente de l'agenda a sa propre entrée |
| `HomePlanning`, `NextMatchPanel` | `src/features/public-home/` | « Mon planning », et ce que le prochain match attend sous sa photo |
| `useReplies`, `useAnswer` | `src/features/team-life/` | Envoi optimiste avec le lien de la bonne personne ; puis les morceaux d'une réponse (dite, « Modifier », boutons, erreur), que chaque ligne place. Le focus suit |
| `FamilyMatchBlock`, `CoachMatchBlock` | `src/features/team-life/MatchActionCards.tsx` | Les mêmes blocs sur l'accueil et sur la fiche d'un match (`ActionCenter`) |
| `coachSummary` | `src/features/team-life/coach-step.ts` | Ce que le coach lit d'un match, et la seule action du moment |
| `Podium` | `src/features/tables/Podium.tsx`, `podium.module.css` | Dessiné en CSS, unités relatives à la largeur du cadre ; aucun filtre, donc même rendu dans Safari |
| `PodiumCard`, `standing.ts` | `src/features/tables/` | Le podium en tête de la page Tables, le rang et l'écart. L'espace licencié le lit avec le jeton de la personne (`getMemberTableLeaderboard`), l'espace club avec la session (`loadClubLeaderboard`) : sans preuve, l'API réduit les noms et donne aux mineurs un identifiant au hasard |
| `TablesLayout`, `TablesWeeks`, `PostTile` | `src/features/tables/` | La page, ses cartes de match et leurs quatre postes, les mêmes dans les deux espaces ; seul `renderPosts` change (`TableMatchPosts` désigne, `PublicMatchPosts` s'inscrit) |
| `NextEvents`, `AttendanceHistory`, `OccurrenceView` | `src/features/team-life/` | Page Entraînements : prochain rendez-vous, assiduité, séance et appel. La séance ouverte est dans l'adresse (`rememberInUrl`, `push`) |
| `RemindSheet` | `src/features/reminders/` | Le panneau de relance de toute l'application ; `RemindBlock` (match, séance), `RemindButton` (sondage) et `TrainingRemindSheet` (depuis la liste) l'ouvrent |
| `ConvocationEditor` | `src/features/team-life/` | Page de convocation : brouillon enregistré 0,5 s après la dernière frappe, un envoi à la fois, aperçu de l'API relu ensuite ; « Envoyer » reste fermé tant que l'aperçu ne correspond pas |
| `CountsRow` | `src/features/team-life/` | Les chiffres d'une séance ou d'un match, côte à côte |
| `LicensedStage`, `STEP_TEXT` | `src/features/licensed-access/`, `src/features/accounts/AccountAuthForm.tsx` | L'étape remonte à l'écran, qui porte le titre ; dans un panneau, le formulaire écrit son titre lui-même |
| `Ring` | `src/components/ui/` | Attente courte : anneau fin, de la taille des icônes du bouton |
| `SlowLogo` | `src/components/brand/` | Logo d'attente, posé une fois dans `app/layout.tsx`. CSS seul : il suit `data-loading="page"` (`PageSkeleton`, `ListSkeleton`) après 0,5 s. `ListSkeleton part` : morceau d'une page déjà là, sans logo |
| `CodeInput` | `src/components/ui/` | Six cases dessinées, un seul champ (`one-time-code`) |
| `ClubSpaceEntry` | `src/components/public/` | L'entrée vers l'espace club, seulement pour qui y a droit ; menu du haut et Mon compte |
| `ResultsFilter` | `src/features/results/` | Le bouton de filtre commun ; le choix est dans l'adresse |

Les lignes s'adaptent à la largeur de leur **carte** (`@container`), pas à celle de l'écran. Mesures et choix : [`CHOIX.md`](design-system/CHOIX.md).

### Parcours et formulaires (étape 3)
- `lib/ui/use-steps.ts` : parcours par étapes, gardé dans l'adresse (`?etape=2`) ; `allowed` empêche d'ouvrir une étape sans ce qui la précède. Convocation, sondage, dérogation. Habillage : `components/ui/Steps.tsx` (`StepBars`, `StepFoot`), choix : `components/ui/Mark.tsx`.
- `lib/ui/use-leave-guard.ts` : saisie non envoyée, un lien de la page ou la fermeture de l'onglet demande avant de partir. Le retour du navigateur n'est pas couvert.
- Vues et filtres : `rememberInUrl` puis `useSearchParams` (Next suit `replaceState`), sans état en double.
- `derogation-requests/slot-rows.ts` : la journée d'un gymnase en lignes (libre, occupé, refusé avec sa raison), fonction pure et testée. L'API décide de ce qui est libre ; l'écran n'en retire rien.

### Ton et sondages (étape 4)
- `lib/ui/tone.tsx` : `FormalTone` entoure l'espace du club et la plateforme ; `useSay()` rend `say("tu", "vous")` dans un composant partagé. Sans lui, on tutoie. Une fonction sans composant reçoit `say` en paramètre. Les phrases sans personne (« À réessayer dans un instant ») n'en ont pas besoin.
- `lib/ui/tone.test.tsx` et `lib/ui/words.test.ts` lisent le code des écrans (le premier suit les imports depuis `app/c` et `app/platform`) et refusent le tutoiement dans l'espace du club, et les mots abandonnés partout.
- `features/matches/VenueBookingView.tsx` : la feuille de réservation, serveur, pour les deux espaces ; chacun lui donne sa façon de lire matchs et équipes. Côté licenciés, `VenueBookingAccess` ne montre la page qu'au coordinateur et à l'administrateur ; son contenu est déjà public.
- `features/polls/recipients.tsx` : ligne d'une personne, cases et « Tout choisir », pour le club et les coachs.
- `features/polls/` : `PollCard` (liste), `detail-blocks` (barres, lignes, blocs dépliés) servent aux sondages du club et à ceux des coachs ; seuls les appels d'API diffèrent. Les catégories du filtre viennent toujours des résultats sans filtre.
