# Plan 06 : des textes compréhensibles par un dirigeant dans l'administration

Written against: 1d54134 (`main`). Statut : **à valider par Rida, rien n'est codé.**

## Evidence chain

- Surface : Suivi, Réglages et page FBI de `/c/{slug}/admin/*`
- Problem : l'admin lit du vocabulaire de développeur (« cron côté ball-manager-back », « jobs FBI », « Parser », « AES-256-GCM », « success »)
- Design evidence : demande de Rida (plan 06, « réécriture des descriptions techniques »). `MASTER.md` §1 donne le caractère « Direct, exact » et le public « les dirigeants, les coachs et les familles »
- Owner : chaque page ou composant porte son texte
- Uncertainty : la règle FFBB / FBI (texte n°9) est à confirmer par Rida

## Design decision

Dire ce que l'écran fait pour le club et ce que l'admin a à faire. Ne jamais nommer un outil interne. Garder les noms que l'admin connaît : FFBB, FBI, e-Marque, OTM.

Vocabulaire : « job » → « opération » ; « parser » → « lire » ; « cron », « tâche de fond » → « automatiquement ».

## Changes : textes avant / après

### Descriptions d'onglets

1. **Synchronisation**, `admin/sync/page.tsx:60`
   - Avant : Suivi des dernières exécutions automatiques pour {club}. Tableau de bord de lecture, les jobs tournent seuls (cron côté ball-manager-back), sans intervention nécessaire ici.
   - Après : **Les derniers échanges automatiques avec la FFBB et FBI pour {club}. Tout se fait seul, vous n'avez rien à lancer ici.**
2. **Équipes**, `admin/teams/page.tsx:20`
   - Avant : Structure sportive du club. La synchronisation FFBB réutilise ces équipes (résolution par catégorie, sexe et numéro, jamais par le nom).
   - Après : **Les équipes du club. La FFBB les reconnaît par leur catégorie, leur sexe et leur numéro : vous pouvez changer leur nom sans risque.**
3. **Intégrations**, `admin/integrations/page.tsx:36`
   - Avant : Sources de données automatiques de {club}. Aucune opération manuelle sur fichier n'est nécessaire au fonctionnement normal, les boutons ci-dessous sont des outils de diagnostic admin.
   - Après : **D'où viennent les données de {club}. Tout est automatique, les boutons ci-dessous servent seulement en cas de problème.**

### Page FBI, `admin/integrations/fbi/page.tsx`

4. En-tête
   - Avant : Identifiants FBI propres à {club}. Jamais partagés avec un autre club de la plateforme. FBI enrichit le calendrier FFBB déjà en place, {club} fonctionne normalement sans FBI.
   - Après : **Les identifiants FBI de {club}, jamais partagés avec un autre club. FBI ajoute les feuilles de match et les statistiques ; sans FBI, le calendrier et les résultats fonctionnent normalement.**
5. Mot de passe, `FbiCredentialsForm.tsx:57`
   - Avant : Jamais affiché ni renvoyé une fois enregistré, chiffré (AES-256-GCM) côté ball-manager-back
   - Après : **Enregistré de façon chiffrée, jamais réaffiché**
6. Documents e-Marque
   - Avant : « Connecté » prouve juste que l'identifiant/mot de passe FBI fonctionnent, ça ne récupère rien tout seul. […] traitement (OCR/PDF) […]
   - Après : **Les feuilles de match sont récupérées automatiquement, en deux étapes : le téléchargement depuis FBI, puis la lecture pour en tirer la composition, les statistiques et les officiels. Ces boutons lancent chaque étape tout de suite, sans attendre le prochain passage automatique.**
   - Titre de l'étape 2 : « Traiter les documents téléchargés » → **Lire les documents téléchargés**
7. Bouton et messages de l'étape 1, `ProcessFbiJobsButton.tsx:81, 100, 103, 109, 118`
   - « Traiter les jobs FBI en attente » → **Lancer les opérations FBI en attente**
   - « {n} jobs traités » → **{n} opération(s) traitée(s)**, accordé au singulier et au pluriel
   - « arrêté après plusieurs lots entièrement en échec, vérifiez le statut FBI avant de recliquer » → **arrêt après plusieurs échecs, testez la connexion FBI avant de relancer**
   - Le bouton lance toute la file FBI, pas seulement les téléchargements : ne pas écrire « Télécharger »
8. Bouton et message de l'étape 2, `ParseFbiDocumentsButton.tsx:51, 73`
   - « Parser les documents téléchargés » → **Lire les documents téléchargés**
   - « Rien à parser pour l'instant. » → **Aucun document à lire pour l'instant.**
9. Calendrier. **À confirmer par Rida**
   - Avant : FFBB reste la seule source du calendrier, FBI est utilisé ici uniquement pour VÉRIFIER ce calendrier […]
   - Après : **Les matchs viennent de la FFBB. FBI sert à vérifier les dates, les horaires et les salles : en cas d'écart, FBI fait foi. Les écarts à vérifier apparaissent dans l'onglet Anomalies de Suivi.**
   - Bouton, `ReconcileFbiScheduleButton.tsx:55` : « Vérifier le calendrier (FFBB vs FBI) » → **Comparer le calendrier avec FBI**
   - Message, `:42` : « Vérification empilée, elle démarrera au prochain traitement des jobs FBI. » → **Vérification en attente, elle démarrera au prochain passage automatique.**
10. Dérogations
    - Avant : Une seule connexion FBI vérifie toutes les demandes d'un coup plutôt que match par match, état, dates, […]
    - Après : **Vérifie toutes les demandes en une fois. L'état, les dates, le motif et la réponse de l'adversaire apparaissent ensuite dans l'onglet Dérogations FBI de Suivi. Pour une seule demande, ouvrez son match et cliquez sur « Vérifier sur FBI ».**
11. Récupération automatique
    - Avant : Le changement de ce réglage depuis cette page n'est pas encore disponible, contactez l'équipe technique pour le modifier.
    - Après : **Pour changer ce réglage, contactez l'équipe Ball Manager.**

### Statuts affichés en anglais (petit ajout de code)

12. Intégrations → FFBB → « Résultat », `admin/integrations/page.tsx:56`, et message après « Relancer maintenant », `TriggerFfbbSyncButton.tsx:26`
    - Avant : `success`, `partial`, `error`, tels que renvoyés par l'API
    - Après : **Réussie, Partielle, Erreur, En cours**, les libellés déjà affichés dans l'onglet Synchronisation
    - Comment : sortir les libellés de `RUN_STATUS` (`admin/sync/page.tsx`) dans `src/features/admin/sync-status.ts`, utilisé aux trois endroits. Un statut inconnu reste affiché tel quel.

### Réglages → Club

13. Fuseau horaire, `ClubSettingsForm.tsx`
    - « Identifiant IANA, ex. Europe/Paris. » → **Par exemple Europe/Paris**

## Reuse

- Libellés de `RUN_STATUS`, `src/app/c/[clubSlug]/admin/sync/page.tsx`
- Aucun nouveau composant, aucun nouveau paquet

## Scope

- Inherit : les écrans ci-dessus, pour les admins de club
- Verify : onglet Synchronisation inchangé après l'extraction du point 12
- Exclude : URL, appels API, droits, logique des boutons ; journal d'erreur brut de Synchronisation (`run.errorLog`) et messages renvoyés par l'API, écrits dans `ball-manager-back` ; espace licencié ; app mobile

## Validation

- Tests d'abord pour le point 12 : chaque statut connu a son libellé, un statut inconnu est affiché tel quel ; le message après « Relancer maintenant » est en français
- Accords au singulier et au pluriel du point 7 : test sur 1 et 2 opérations
- Interface : 390 px et 1280 px, avec et sans FBI configuré
- `grep -rnE "\bjobs?\b|cron|ball-manager-back|AES|OCR|IANA|[Pp]arser" src/features/admin "src/app/c/[clubSlug]/admin"` ne renvoie plus que des commentaires, du code et des tests
- Repository : `npm run typecheck` → 0 erreur ; `npm run lint -- --max-warnings 0` → 0 avertissement ; `npm test` → tout passe ; `npm run build` → réussi

## Stop conditions

- S'arrêter si un test existant doit changer pour autre chose qu'un texte listé ici.
- S'arrêter si un composant à modifier est aussi affiché dans `/public/*`.

## Livraison

Branche `fix/textes-techniques`, deux commits (textes, puis statuts), une PR.

## Design documentation

- Après validation : `MASTER.md`, ligne « Copy » : « Pas de vocabulaire interne (job, cron, parser, nom de dépôt) ; tournure neutre pour un composant partagé entre les deux espaces »
