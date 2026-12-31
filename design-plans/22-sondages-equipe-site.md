# Plan 22 : sondages d'équipe sur le site

Dépôts : `ball-manager-web` (e36a738), avec `ball-manager-app` (8f17807) comme modèle. Aucun changement d'API ni d'app. Statut : **validé par le club le 25/12/2026, avec ses maquettes, en ligne.**

Suite du lot 3 du plan 21 (`21-accueil.md`).

## Constat

1. Un coach ne peut créer un sondage que dans l'app. Sur le site, il peut répondre aux sondages, pas en poser ni lire les réponses.
2. L'API est complète (`/v1/public/clubs/{club}/team-polls`) : créer, lister, résultats, destinataires, relancer, clore, rouvrir, supprimer. Elle vérifie elle-même que la personne gère toutes les équipes visées.
3. L'espace club a déjà les composants : aperçu sur le téléphone, relance et ses limites, réouverture, suppression, historique des relances. Mais leurs textes vouvoient, et trois d'entre eux ramènent vers l'espace club ou rechargent une page rendue par le serveur.

## Design decision

### Où le coach le trouve

- **Accueil** : bouton « Créer un sondage » en haut, comme dans l'app et sur la maquette du plan 21, et un raccourci « Sondages ». Seulement dans l'onglet du coach.
- **Page de l'équipe** : « Sondages de l'équipe », les trois premiers, « Nouveau » et « Tout voir », seulement pour qui gère l'équipe.

### Les écrans

| Adresse | Écran |
|---|---|
| `/public/{club}/sondages` | Tous les sondages de ses équipes : en cours, puis terminés depuis moins de 30 jours |
| `/public/{club}/sondages/nouveau?equipe=…` | Créer et envoyer, l'équipe déjà cochée |
| `/public/{club}/sondages/{id}/resultats` | Suivre, relancer, clore, rouvrir, supprimer |
| `/public/{club}/sondages/{id}` | **Inchangé** : l'écran de réponse, cible des notifications |

### Mêmes possibilités que l'app, élément par élément

| Dans l'app | Sur le site |
|---|---|
| Titre (80), question (200), compteurs | Identique |
| Un choix, plusieurs, texte libre ; 2 à 20 choix | Identique |
| Équipes : celles du coach, toutes pour un admin | Identique |
| Clôture : 24 h, 3 jours, 1 semaine, 2 semaines, autre date | Identique, avec la date affichée |
| « Les joueurs voient les résultats », relance automatique 48 h avant | Identique, même réglage de départ |
| Erreurs sous chaque champ, après y avoir touché | Identique |
| Réponses, sans réponse, non joignables | Identique |
| Barres de résultats | Identique |
| Liste des personnes : sans réponse, réponses, non joignables | Identique, plus un filtre par choix |
| Texte libre jamais coupé, date de réponse | Identique |
| Relancer avec un message, 3 fois au plus, 12 h d'écart | Identique, plus l'historique des relances |
| Clore, rouvrir (garder ou changer la date), supprimer, avec confirmation | Identique |
| « Envoyé à N personnes (M joignables) » après l'envoi | Identique |

En plus sur le site : « Précisions » (l'API l'accepte déjà), l'aperçu sur le téléphone, et une confirmation avant l'envoi, car un sondage envoyé ne peut plus être modifié.

### Droits et pannes

- L'API décide. Personne sans équipe à gérer : « Réservé aux coachs ». Sondage inconnu ou d'une autre équipe : « Sondage introuvable », sans dire lequel des deux.
- Toutes les personnes de l'appareil sont envoyées, comme dans l'app : un coach qui a ouvert l'onglet d'un enfant garde ses sondages.
- Limite de sondages ouverts par équipe, audience vide, relance trop tôt : le message de l'API, au bon endroit. Panne : « Réessayer », et le formulaire garde ce qui est écrit.

## Changes

1. Règles et calculs du formulaire repris de l'app (`team-poll-model.ts`, `close-date.ts`), avec les mêmes tests.
2. Client `publicTeamPolls` dans `src/lib/api/polls.ts` ; aucun jeton dans une adresse.
3. Composants de l'espace club réutilisés avec des textes et des retours réglables. **L'espace club garde ses textes et son comportement**, vérifiés par ses tests actuels.
4. Espace club, liste vide des sondages d'équipe : « depuis l'app » devient « depuis l'app ou le site ».
5. `docs/FONCTIONNALITES.md` mis à jour.

## Validation

- Coach d'une équipe, de deux équipes, admin, joueur, coach qui a ouvert l'onglet d'un enfant.
- Les trois types de réponse ; sondage ouvert, clos, échu, rouvert, supprimé ; chaque erreur de l'API.
- 320, 390, 768 et 1 280 px, clavier compris. Lint, types et tests sans avertissement.
- Aucun envoi réel : les tests n'appellent jamais la vraie API.

## Stop conditions

- Un composant de l'espace club doit changer d'aspect pour être réutilisé.
- Un changement d'API devient nécessaire.

## Maquettes

Envoyées au club le 25/12/2026, faites avec les composants du site et des noms fictifs : page de l'équipe, liste, création et suivi sur téléphone ; création et suivi sur ordinateur. Elles ne montrent ni les fenêtres de confirmation ni les messages d'erreur.
