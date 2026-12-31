# Vouvoyer partout dans Suivi, Réglages et Tâches coachs

Written against: 8bd238d (`main`). Statut : validé par le club, en ligne.

## Evidence chain

- Surface : `/c/{slug}/admin/*` (Suivi, Réglages, page FBI, Tâches coachs)
- Problem : la même tâche tutoie et vouvoie. `DerogationsList.tsx:191` dit « Une demande attend ta réponse », l'accueil (`dashboard/page.tsx:169`) « attendent votre réponse » ; `TeamsManager.tsx:204` dit « Enregistrez une équipe ».
- Design evidence : `design-system/scsb/MASTER.md`, §2, ligne « Copy » : « Tutoiement côté licenciés, vouvoiement côté club »
- Owner : chaque composant porte son texte ; il n'y a pas de fichier de traduction
- Scope and affected surfaces : fichiers listés sous « Changes »
- Uncertainty : les messages venus de l'API (`ApiError.message`) sont écrits dans `ball-manager-back`, hors de ce plan

## Design decision

Vouvoiement dans les composants réservés au club. Tournure neutre, sans « tu » ni « vous », dans les deux composants partagés avec l'espace licencié (`DerogationsList`, `CoachTasksManager`) : un seul texte convient aux deux publics, sans nouvelle prop.

## Reuse

- Aucun token, composant ni variante à créer
- Exemplar : `src/features/admin/TeamsManager.tsx:204` et `:210`

## Changes

Remplacer uniquement les mots indiqués. Les numéros de ligne valent pour 8bd238d.

1. « Réessaie » → « Réessayez » ; « réessaie » → « réessayez »
   - `src/features/admin/TriggerFfbbSyncButton.tsx:31`, `ResolveIssueButton.tsx:23`, `DismissIssueButton.tsx:23`, `RelaunchEmarqueButton.tsx:26`, `FbiCredentialsForm.tsx:46`, `TestFbiConnectionButton.tsx:41`
   - `src/server/actions/club-settings.ts:53` et `:56`
2. `src/server/actions/club-settings.ts:50` : « Tu n'as pas les droits » → « Vous n'avez pas les droits »
3. `src/features/admin/ProcessFbiJobsButton.tsx:103` : « vérifie le statut FBI » → « vérifiez le statut FBI »
4. `src/features/admin/VenueClosuresManager.tsx:57` : « Choisis le gymnase » → « Choisissez le gymnase »
5. `src/features/admin/ClubAppearanceForm.tsx`
   - `:59` « Choisis une image » → « Choisissez une image »
   - `:91` « Colle l'adresse d'une image, ou importe un fichier depuis ton appareil » → « Collez l'adresse d'une image, ou importez un fichier depuis votre appareil »
   - `:123` « Laisse vide » → « Laissez vide »
6. `src/app/c/[clubSlug]/admin/issues/page.tsx`
   - `:47` « vérifie l'horaire » → « vérifiez l'horaire ». Ne pas toucher à « FBI fait foi » (voir « Scope »)
   - `:78` « Retire une anomalie » → « Retirez une anomalie »
7. `src/app/c/[clubSlug]/admin/integrations/fbi/page.tsx`
   - `:87` « Recharge la page » → « Rechargez la page »
   - `:135` « tu peux aussi ouvrir son match et cliquer » → « vous pouvez aussi ouvrir son match et cliquer »
   - `:157` « contacte l'équipe technique » → « contactez l'équipe technique »
   - Preserve : `:98` « Vérifie que les identifiants enregistrés fonctionnent » décrit le bouton (3e personne), ce n'est pas un tutoiement
8. `src/features/admin/DerogationsList.tsx` (partagé avec l'espace licencié : tournure neutre)
   - `:133`, texte aussi visible dans l'espace licencié : « Lance une vérification globale depuis Intégrations → FBI pour récupérer les demandes de dérogation connues de FBI. » → « Les demandes de dérogation apparaîtront après une vérification globale, à lancer depuis Intégrations → FBI. »
   - `:166` « Choisis un autre filtre ci-dessus. » → « Un autre filtre peut donner des résultats. » ; « Choisis un autre filtre, ou ouvre les archives (matchs passés). » → « Un autre filtre peut donner des résultats. Les matchs passés sont dans les archives. »
   - `:191` « Une demande attend ta réponse (voir ci-dessous). » → « Une demande attend la réponse du club (voir ci-dessous). »
9. `src/features/coach-tasks/CoachTasksManager.tsx:162` (partagé avec l'espace licencié) : « Ajoute une première tâche : elle apparaîtra dans la checklist de la semaine des coachs concernés » → « La première tâche créée apparaîtra dans la checklist de la semaine des coachs concernés »
10. `src/server/actions/club-settings.test.ts:76` : attendre « Enregistrement impossible. Réessayez. » (seul test existant à modifier)

- Preserve : sens, ponctuation, `ApiError.message` prioritaire, logique et mise en page
- Verify : relire en entier chaque fichier de `src/features/admin/` et de `src/app/c/[clubSlug]/admin/` pour repérer un impératif oublié ; le signaler, et le corriger seulement s'il est réservé au club

## Scope

- Inherit : espace club ; espace licencié pour les deux composants partagés, en tournure neutre
- Verify : `/public/{club}/derogations` et la gestion des tâches coachs de l'espace public
- Exclude : tout autre texte de `/public/*`, `features/polls`, `features/team-life` (tutoiement voulu) ; textes techniques (plan 06) ; contradiction FFBB / FBI sur la source du calendrier (décision du club attendue)

## Validation

- Product : un admin ne lit plus aucun « tu » dans Suivi, Réglages, la page FBI et Tâches coachs
- Interface : 390 px et 1280 px ; listes vides, erreur de l'API, filtre sans résultat dans Dérogations FBI
- System : aucun nouveau composant, aucune nouvelle prop
- Repository : `npm run typecheck` → 0 erreur ; `npm run lint -- --max-warnings 0` → 0 avertissement ; `npm test` → tout passe ; `npm run build` → réussi

## Stop conditions

- S'arrêter si un test existant autre que `club-settings.test.ts:76` doit changer.
- S'arrêter si un autre composant à modifier est aussi affiché dans `/public/*`.
- S'arrêter si une ligne citée ne correspond plus.

## Design documentation

- Après validation : préciser dans `MASTER.md`, ligne « Copy », « composant partagé entre les deux espaces : tournure neutre »
