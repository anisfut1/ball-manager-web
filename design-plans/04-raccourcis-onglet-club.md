# Plan 04 : raccourcis dans l'onglet Club

Written against: d861d6b (`main`). Statut : validé par le club, en ligne, titre changé en « Membres et accès ». Le vouvoiement, prévu à l'origine dans ce plan, est déjà fait (04a, PR 79).

## Evidence chain

- Surface : `/c/{slug}/admin/settings` (Réglages → Club)
- Problem : la section annonce « Tout ce qui se configure pour le club, au même endroit », mais quatre écrans utiles à l'admin sont ailleurs, sans lien depuis Réglages :
  - les rôles (coach, coordinateur, admin public) se posent dans **Joueurs** ;
  - **Accès publics** ne s'ouvre que depuis un bouton de Tables de marque ;
  - la **connexion FBI** est une sous-page d'Intégrations ;
  - l'**espace public** n'a de lien que dans la barre du haut, absente en mobile.
- Design evidence : `features/admin/admin-sections.ts` (description de Réglages), `docs/FONCTIONNALITES.md` §2 et §3.3
- Owner : `src/app/c/[clubSlug]/admin/settings/page.tsx`
- Uncertainty : la liste des quatre raccourcis est une proposition, la maquette d'origine n'est pas dans le dépôt

## Design decision

Une troisième partie en bas de l'onglet Club, « Membres et accès », avec quatre lignes. Pas de raccourci vers Équipes, Gymnases ou Intégrations : ce sont déjà les onglets voisins. En bas, car les réglages du club restent la raison de venir ici.

| Ligne | Précision affichée | Lien |
| --- | --- | --- |
| Rôles des membres | Coach, coordinateur ou admin de l'espace public, depuis la liste des joueurs | `/c/{slug}/joueurs` |
| Accès publics | Liens personnels des licenciés et demandes à valider | `/c/{slug}/tables/public-access` |
| Connexion FBI | Identifiant, mot de passe et test de connexion | `/c/{slug}/admin/integrations/fbi` |
| Espace public | Ce que voient les licenciés et les visiteurs | `/public/{slug}/matchs` |

Description de la partie : « Rôles, liens personnels, connexion FBI et espace public ».

## Reuse

- `QuickLink` : `src/features/dashboard/QuickLink.tsx`, déjà utilisé sur l'accueil
- `SettingsSection` (même fichier que la page) et `Card` (`padded={false}`, `divide-y divide-border overflow-hidden`)
- Icônes lucide : `UserCog` (titre), `Users`, `KeyRound`, `PlugZap`, `Globe`
- Aucun nouveau composant, aucun nouveau paquet

## Changes

1. Test d'abord, `src/app/c/[clubSlug]/admin/settings/page.test.tsx`, sur le modèle de `admin/derogations/page.test.tsx` : titre « Réglages », onglet « Club » actif, les quatre liens avec leur `href`, dans l'ordre, après les deux formulaires.
2. `src/app/c/[clubSlug]/admin/settings/page.tsx` : ajouter la partie après « Apparence ».
   - Preserve : les deux formulaires, la description de l'onglet, la largeur de page
3. `docs/FONCTIONNALITES.md` : §3.3 (une ligne) et §10 (entrée datée).

## Scope

- Inherit : l'onglet Club, pour les admins de club
- Verify : l'accueil, qui utilise aussi `QuickLink`, reste identique
- Exclude : déplacer une page ou changer une URL ; état affiché sur les lignes (« FBI connecté », nombre de demandes), qui demanderait des appels API ; page Accès publics elle-même ; app mobile (plan 05)

## Validation

- Product : depuis Réglages → Club, un admin atteint chacun des quatre écrans en un clic
- Interface : 390 px et 1280 px, sans débordement ; navigation au clavier sur les quatre lignes
- Repository : `npm run typecheck` → 0 erreur ; `npm run lint -- --max-warnings 0` → 0 avertissement ; `npm test` → tout passe ; `npm run build` → réussi, mêmes routes

## Stop conditions

- S'arrêter si `QuickLink` doit être modifié.
- S'arrêter si un des quatre liens est refusé à un `club_admin`.

## Livraison

Branche `feat/raccourcis-onglet-club`, un commit, une PR.

## Design documentation

- None
