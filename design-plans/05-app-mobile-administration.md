# Plan 05 : l'administration de l'app mobile rangée comme le site

Dépôt concerné : `anisfut1/ball-manager-app` (ce plan est rangé dans `ball-manager-web`, avec les autres).
Written against: aa10158 (`ball-manager-app`, `main`). Statut : validé par Rida et réalisé (`ball-manager-app`, PR 74). Reste le test sur téléphone et la publication sur les stores.

## Evidence chain

- Surface : `src/app/(app)/c/[clubSlug]/admin/index.tsx`, ouverte depuis Profil → « Administration du club », et les écrans `admin/*`
- Problem :
  - le site range l'administration en Suivi, Tâches coachs, Réglages ; l'app garde 9 lignes en deux blocs, où Anomalies et Dérogations FBI sont séparées ;
  - les noms diffèrent : « Suivi des stats » / « Stats », « Réglages du club » / « Club » ;
  - aucun compteur pour les dérogations à traiter ;
  - Tâches coachs est absent ;
  - les écrans d'administration tutoient, alors que le site vouvoie les admins ;
  - le statut FFBB s'affiche en anglais (`integrations.tsx:94` et `:100`, `synchronisation.tsx:54`).
- Design evidence : plans 02, 03, 04a et 06 du site, validés ; le commentaire de `PAGES` annonce « mêmes contenus que le site »
- Uncertainty : aucune donnée de l'API à créer, `GET /v1/clubs/{clubId}/derogations` est déjà dans le contrat généré

## Design decision

Trois blocs titrés sur l'écran existant, **pas d'onglets** : sur téléphone, une liste montre tout d'un coup et chaque écran reste à un seul appui.

| Bloc | Lignes, dans l'ordre |
| --- | --- |
| Suivi | Anomalies, Dérogations FBI, Synchronisation, Stats |
| Organisation | Tâches coachs (s'ouvre sur le site), Réservation salle |
| Réglages | Club, Équipes, Gymnases, Intégrations |

Puis, à part, « Ouvrir l'administration sur le site ». « Organisation » n'existe pas sur le site : l'app a en plus Réservation salle, qui n'est ni du suivi ni un réglage.

### Compteurs

- Anomalies : pastille avec le nombre à traiter (hors « corrigées automatiquement »), rouge s'il y a une erreur, orange sinon. Sous-titre : « 2 à corriger, 1 à vérifier ».
- Dérogations FBI : pastille orange avec le nombre où `actionRequired` est vrai. Sous-titre : « 2 attendent la réponse du club ».
- À zéro : pas de pastille, sous-titre « Rien à signaler » / « Aucune réponse attendue ».
- En cas d'erreur de l'API : pas de pastille, sous-titre neutre, l'écran reste utilisable. Aujourd'hui, une erreur sur les anomalies affiche à tort « Rien à signaler » : à corriger ici.

## Reuse

- `SectionHeader`, `Card`, `ListRow`, `Badge` : `src/components/ui`
- `adminCall` : `src/api/endpoints/admin.ts`
- `WebBrowser.openBrowserAsync` et `env.webUrl`, déjà utilisés sur cet écran
- Aucun nouveau composant, aucun nouveau paquet, aucun module natif

## Changes

### Lot 1 : écran d'accueil de l'administration

1. Tests d'abord, `src/features/admin/admin-home-screen.test.tsx`, sur le modèle de `integrations-screen.test.tsx` : blocs et lignes dans l'ordre, routes ouvertes, compteurs, zéro, erreur de l'API, lien Tâches coachs.
2. `src/api/endpoints/admin.ts` : `adminApi.derogations(slug)`. `src/api/queryKeys.ts` : `adminDerogations(slug)`.
3. `admin/index.tsx` : les trois blocs. Tirer pour rafraîchir recharge les deux compteurs.
4. Tâches coachs ouvre `{webUrl}/c/{slug}/admin/taches-coachs`.
5. Titres d'écran alignés : `stats.tsx` « Stats », `reglages.tsx` « Club ».
6. Répondre à une dérogation ou lancer « Vérifier toutes les dérogations » recharge aussi `adminDerogations`.

### Lot 2 : textes et statuts

7. Vouvoiement dans les écrans réservés aux admins : `AdminLogin.tsx:22, 39`, `admin/index.tsx:33, 70`, `anomalies.tsx:27`, `integrations.tsx:214, 323`, `reglages.tsx:96`, `equipes.tsx:46, 113`, `gymnases.tsx:76, 196`. Mêmes formulations que le site quand la phrase y existe.
8. Statut de synchronisation en français (« Réussie », « Partielle », « Erreur », « En cours ») aux trois endroits cités. Un statut inconnu reste affiché tel quel.
9. `equipes.tsx:46` → « La FFBB reconnaît les équipes par leur catégorie, leur sexe et leur numéro : vous pouvez changer leur nom sans risque, ou en créer une avant son engagement. »

## Scope

- Verify : Profil → Administration du club ; raccourci « Réservation salle » de l'écran Matchs ; connexion admin par mot de passe et par compte
- Exclude : aucune route renommée (`admin/anomalies`, `admin/reglages`…) ; tout le reste de l'app, qui tutoie les licenciés, dont l'écran Dérogations partagé avec les coachs ; écran natif pour Tâches coachs (plan à part) ; `ball-manager-back`

## Livraison

- Il faut l'accès en écriture à `ball-manager-app`, limité à la branche `feat/admin-mobile` : deux commits (un par lot), une PR, pas de fusion sans accord.
- **Nouvelle version sur les stores.** `expo-updates` n'est pas installé : les utilisateurs verront le changement seulement après une build EAS et une publication App Store / Google Play, faites par Rida. Le numéro de version n'est pas modifié dans ce plan.

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` : 0 erreur, nombre de tests avant et après
- Documentation Expo 57 consultée avant d'écrire du code (règle de `AGENTS.md`), si le réseau de la session le permet
- Manuel, par Rida, sur iPhone et Android : les trois blocs, les compteurs comparés au site, Tâches coachs, texte agrandi dans les réglages du téléphone

## Stop conditions

- S'arrêter si une route doit changer ou si un module natif devient nécessaire.
- S'arrêter si un test existant doit changer pour autre chose qu'un texte listé ici.
- S'arrêter si le contrat généré ne permet pas de compter les dérogations.

## Design documentation

- Après validation : `docs/MOBILE_PARITY_MATRIX.md:26` indique encore « WEB-ONLY » pour l'administration, à mettre à jour dans la même PR
