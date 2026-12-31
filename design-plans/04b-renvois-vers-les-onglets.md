# Nommer les onglets de Suivi par leur vrai nom dans les renvois

Written against: 8bd238d (`main`). Statut : validé par le club, en ligne. À exécuter après `04a-vouvoiement-espace-club.md` (même paragraphe de la page FBI).

## Evidence chain

- Surface : `/c/{slug}/admin/integrations/fbi`
- Problem : la page renvoie à la « page Dérogations ». Dans le menu, « Dérogations » ouvre les demandes internes (`/c/{slug}/derogations`) ; les demandes FBI sont dans l'onglet « Dérogations FBI ». Un message cite aussi une « page Anomalies e-Marque/FBI » qui n'existe pas.
- Design evidence : contradiction directe avec les libellés affichés, `src/components/shell/nav.ts` (« Dérogations ») et `src/features/admin/admin-sections.ts` (« Dérogations FBI », « Anomalies »)
- Owner : `admin-sections.ts` pour les noms d'onglets
- Scope and affected surfaces : page FBI et deux boutons qu'elle affiche
- Uncertainty : aucune

## Design decision

Un renvoi cite l'onglet avec son libellé exact et sa section : « l'onglet Dérogations FBI de Suivi », « l'onglet Anomalies de Suivi ».

## Reuse

- Libellés de `src/features/admin/admin-sections.ts`, recopiés tels quels
- Exemplar : `src/features/admin/admin-sections.ts`

## Changes

1. `src/app/c/[clubSlug]/admin/integrations/fbi/page.tsx`
   - `:135` « apparaissent ensuite sur la page Dérogations » → « apparaissent ensuite dans l'onglet Dérogations FBI de Suivi »
   - `:127` « apparaissent sur la page Anomalies » → « apparaissent dans l'onglet Anomalies de Suivi »
   - Preserve : le reste des paragraphes ; écrire l'apostrophe `&apos;` comme dans le fichier
2. `src/features/admin/CheckAllDerogationsButton.tsx`, message de succès
   - « Liste mise à jour sur la page Dérogations. » → « Liste mise à jour dans l'onglet Dérogations FBI de Suivi. »
3. `src/features/admin/ReconcileFbiScheduleButton.tsx`
   - `:38` « voir les anomalies éventuelles sur la page Anomalies » → « voir les anomalies éventuelles dans l'onglet Anomalies de Suivi »
   - `:40` « voir la page Anomalies e-Marque/FBI » → « voir l'onglet Anomalies de Suivi »

- Verify : `grep -rnE "page (Anomalies|Dérogations)" src/features/admin "src/app/c/[clubSlug]/admin" --include=*.tsx` ne renvoie plus que des commentaires ou des titres de tests

## Scope

- Inherit : page FBI
- Verify : renvoi « Intégrations → FBI » de `DerogationsList.tsx`, toujours exact, à laisser
- Exclude : transformer ces renvois en liens ; textes techniques (plan 06)

## Validation

- Product : après une vérification FBI, un admin trouve l'onglet cité du premier coup
- Interface : 390 px et 1280 px ; messages de succès et d'échec des deux boutons
- System : libellés identiques à `admin-sections.ts`
- Repository : `npm run typecheck` → 0 erreur ; `npm run lint -- --max-warnings 0` → 0 avertissement ; `npm test` → tout passe ; `npm run build` → réussi

## Stop conditions

- S'arrêter si les libellés d'onglets ont changé dans `admin-sections.ts`.
- S'arrêter si un test existant doit changer.

## Design documentation

- None
