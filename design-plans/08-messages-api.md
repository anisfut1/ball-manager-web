# Plan 08 : des messages d'erreur compréhensibles depuis l'API

Dépôt concerné : `anisfut1/ball-manager-back`. Written against: 804f0a5. Statut : **à valider par Rida, rien n'est codé.**

## Evidence chain

- Surface : messages de l'API affichés tels quels par le site et l'app
- Problem 1, le plus grave : **des erreurs techniques FBI et FFBB arrivent brutes à l'écran.** Elles peuvent contenir l'adresse de la page, son titre, la liste des champs d'un formulaire, un extrait de page ou une « trace de navigation ». Chemins vérifiés dans le code :

  | Donnée | Écrite par | Affichée dans |
  | --- | --- | --- |
  | `sync_runs.error_log` | `integrations/ffbb/sync.ts:499` (message d'exception) | Synchronisation, site et app |
  | `fbi_integration_status.last_error` | `recordLoginOutcome`, `browser-login-attempt.ts:35` | Intégrations, « Dernière erreur », site et app |
  | `fbi_jobs.last_error` | `src/jobs/process-*.ts` | Test de connexion ; import des licences (renvoyé par l'API, affichage à vérifier) |
  | réponse directe | `fbi-write-routing.ts:165, 180`, `check-all-derogations-sync.ts`, `check-derogation-sync.ts` | Vérifier ou envoyer une dérogation |
  | `result.message` | `respond-derogation.ts:188-194`, `create-derogation.ts:254-257`, `browser-client.ts` | Répondre à une dérogation, en créer une |

- Problem 2 : vocabulaire interne (« job en arrière-plan », « Job introuvable », « slug », « Paramètre de route :jobId manquant », « Jeton invalide »)
- Problem 3 : tutoiement dans des messages lus par les admins du club, alors que leurs écrans vouvoient
- Design evidence : plans 04a et 06. Le back fait déjà ce qu'il faut pour e-Marque : `sanitizeEmarqueError` et `describeLastCheck`, « jamais le message technique brut »
- **Piège** : trois endroits décident d'après le TEXTE du message, `startsWith("Connexion FBI impossible")` (`respond-derogation.ts:68`, `create-derogation.ts:112`, `process-derogation-write.ts:57`). Reformuler sans précaution changerait le traitement d'un envoi à FBI.
- Uncertainty : aucune donnée réelle consultée, je n'ai pas accès à la base

## Design decision

1. **Traduire à la sortie, garder le détail à l'intérieur.** Le texte technique reste en base et dans les journaux, pour diagnostiquer. L'API renvoie un message clair. Les anciennes lignes sont traduites aussi, sans migration.
2. **Une seule fonction par source** : `publicFbiMessage` et `publicFfbbMessage`. D'après le code de l'erreur quand il existe, sinon d'après le texte enregistré. Tout texte non reconnu donne un message général, jamais le texte brut.
3. **Décider d'après un code, plus d'après le texte** : `FBI_CONNECTION_FAILED` remplace les trois `startsWith`.
4. **Tournure neutre** dans les messages réservés au club : ni « tu » ni « vous ». Les messages lus par les licenciés gardent le tutoiement.
5. **Ne jamais affirmer plus que ce qu'on sait** pour un envoi à FBI : « rien n'a été envoyé » seulement quand `notSent` est vrai.

## Messages

### FBI

| Situation | Message proposé |
| --- | --- |
| Identifiants refusés | Connexion à FBI refusée : identifiant ou mot de passe à vérifier dans Intégrations. |
| FBI ne répond pas | FBI ne répond pas pour le moment. Un nouvel essai dans quelques minutes peut suffire. |
| Page FBI modifiée | FBI a changé une de ses pages : cette action ne fonctionne plus. L'équipe Ball Manager doit intervenir. |
| Session expirée | La connexion à FBI a expiré. Un nouvel essai peut suffire. |
| Autre | L'échange avec FBI n'a pas abouti. Si cela se répète, contacter l'équipe Ball Manager. |
| Déjà une opération en cours | Une opération FBI est déjà en cours pour ce club. Réessayer dans quelques instants. |
| Identifiants absents | Les identifiants FBI du club ne sont pas enregistrés (Réglages, onglet Intégrations). |

### Envoi d'une dérogation

| Situation | Message proposé |
| --- | --- |
| Interrompu, `notSent` vrai | L'envoi à FBI a été interrompu. Rien n'a été envoyé. |
| Interrompu, résultat inconnu | L'envoi à FBI a été interrompu. Vérifier sur FBI avant de recommencer : la demande a peut-être été enregistrée. |
| Aucune confirmation | FBI n'a pas confirmé l'enregistrement. Vérifier sur FBI avant de recommencer. |
| Page ou bouton introuvable avant l'envoi | FBI a changé cette page. Rien n'a été envoyé. L'équipe Ball Manager doit intervenir. |
| Match absent de FBI | Le match n° {n} n'apparaît pas parmi ceux pour lesquels FBI accepte une dérogation. |
| Refus écrit par FBI | Texte de FBI conservé, c'est l'explication officielle |

### FFBB (Synchronisation)

| Situation | Message proposé |
| --- | --- |
| FFBB injoignable ou en erreur | La FFBB ne répond pas. Un nouvel essai se fera automatiquement. |
| Réponse inattendue | La FFBB a renvoyé des données inattendues. L'équipe Ball Manager doit intervenir. |
| Code club introuvable | Aucun club trouvé à la FFBB pour le code {code}. |
| Exécution interrompue | Synchronisation interrompue avant la fin. Un nouvel essai se fera automatiquement. |
| Autre | La synchronisation a échoué. Si cela se répète, contacter l'équipe Ball Manager. |

### Vocabulaire et ton

- « Job introuvable. » → « Opération introuvable. »
- « Le slug "{x}" est déjà utilisé par un autre club. » → « L'adresse "{x}" est déjà utilisée par un autre club. »
- « Jeton invalide ou expiré. » et « Jeton de rafraîchissement invalide. » → « Session expirée. Une nouvelle connexion est nécessaire. »
- Ton neutre : `modules/derogations`, `modules/integrations`, `modules/members`, `modules/platform`, `modules/licencies` et `integrations/fbi`, par exemple « Réessaie dans quelques minutes » → « Réessayer dans quelques minutes ».
- Les messages « paramètre de route manquant » ne sont jamais vus par une personne : inchangés.

## Changes

1. **Tests d'abord.** Chaque code et chaque ancien texte donne le bon message. Un texte inconnu contenant une adresse, une trace ou du HTML n'en laisse rien passer. Les trois traitements d'envoi restent identiques.
2. **Lot 1, sûreté** : code `FBI_CONNECTION_FAILED` à la place des trois `startsWith`. Aucun texte modifié.
3. **Lot 2, messages techniques** : les deux fonctions, branchées sur les cinq chemins du tableau.
4. **Lot 3, vocabulaire et ton.**

## Scope

- Inherit : site et app, **sans nouvelle version sur les stores**, puisque le texte vient de l'API
- Verify : `describeLastCheck` lit le texte brut des opérations FBI ; ce texte ne doit pas changer en base
- Verify : usage de `error.code` dans le site et l'app avant de remplacer `BAD_REQUEST` par `FBI_CONNECTION_FAILED`
- Exclude : forme des réponses, statuts HTTP, base de données, logique de connexion et d'envoi à FBI ; messages des licenciés ; emails et notifications

## Validation

- `npm run lint`, `npm run typecheck`, `npm test` : au vert, nombre de tests avant et après
- OpenAPI inchangée, donc types du site et de l'app inchangés
- Manuel, par Rida : Intégrations avec un mauvais mot de passe FBI d'essai, puis Synchronisation. **Ne pas tester l'envoi d'une dérogation**, c'est une action réelle auprès de la FFBB

## Stop conditions

- S'arrêter si un message perd une information utile à l'admin (motif de FBI, numéro du match).
- S'arrêter si le traitement d'un envoi à FBI change, même légèrement.
- S'arrêter si une migration devient nécessaire.
- S'arrêter si un test existant doit changer pour autre chose qu'un texte listé ici.

## Livraison

Accès en écriture à `ball-manager-back`, branche `fix/messages-api`, trois commits, une PR. Pas de fusion sans accord : une fusion met l'API en production pour le site et pour l'app.
