# Plan 31 : Aperçu des liens partagés, sur le tableau d'affichage

Écrit sur : `claude/seo-lot-1` (2f1e5c4). Statut : **validé le 27/12/2026, en ligne.** Dépôts : `ball-manager-web`, `ball-manager-back`.

## Preuves

- Surface : `/public/{club}/partage[?equipe=]` et `/public/{club}/matchs/{id}/partage` (`src/features/share/share-image.tsx`).
- Problème : capture du 27/12 en version d'essai : ni logo du club, ni logo Ball Manager, carte claire générique, police par défaut.
- Règle : `design-system/scsb/MASTER.md` : « blocs nuit (`--night*`, classes `.board`) pour […] le prochain match et le score ; une seule famille, Archivo variable (chiffres en largeur 78 %, noms d'équipe du tableau en capitales étroites) ».
- Modèle : `src/features/matches/detail/Scoreboard.tsx`. Marque : `src/components/brand/ball-manager-mark.png` (`BrandMark`).
- Logos : ils sont chez la FFBB (`api.ffbb.app/assets/{id}`), qui refuse Vercel (docs du back, `ffbb/local-lease.ts`) ; l'API sur Railway y synchronise déjà les matchs.

## Décision

Une même composition pour les quatre images : bandeau haut (contexte, centré), contenu, bandeau bas (date puis lieu sur deux lignes à gauche ; à droite la signature « Propulsé par Ball Manager » suivie de la marque BM, demande du club du 27/12). Sans date ni lieu (club, équipe), la signature est centrée.

- Match : logos sur tuile blanche, noms en capitales étroites, heure ou score en grands chiffres ; trait à la couleur du club sous le score gagnant, perdant atténué.
- Équipe : nom, bilan, cinq derniers résultats (V, D, N).
- Club : logo, nom, trait à la couleur du club.
- Logo absent : marque Ball Manager pour le club (demande du 27/12), initiales sur tuile nuit pour un adversaire.

## Changements

1. `ball-manager-back`, `GET /v1/public/logos/{id}` : renvoie en PNG (300 px au plus) le logo FFBB demandé.
   - Seulement un identifiant déjà connu (`clubs.logo_url` ou `matches.opponent_logo_url`), sinon 404 : jamais un relais ouvert.
   - Cache public long, `X-Content-Type-Options`, délai et taille limités ; refus de la FFBB : 502 sans cache.
   - `npm run docs:routes`, tests, aucune migration.
2. `src/features/share/share-logo.ts` : logo FFBB demandé à l'API, plus à la FFBB. Retirer l'exception de `docs/API_CLIENT.md`.
3. `src/features/share/share-image.tsx` : composition ci-dessus, valeurs des tokens `--night*`, `--success`, `--danger`.
4. `src/features/share/fonts/` : quatre graisses fixes d'Archivo (licence OFL jointe) ; `next/og` ne lit pas les polices variables.
5. `src/features/share/share-text.ts` : date et lieu séparés ; cinq derniers résultats d'une équipe.

## Portée

- Inchangé : textes, titres, pages du site, app. Aucun nom de personne.
- À vérifier : nom long, gymnase au nom long, score à trois chiffres, match annulé ou reporté, couleur de club claire ou sombre, logo large ou transparent, équipe sans match, poids sous 300 Ko.

## Validation

- `npx vitest run`, `npx tsc --noEmit`, `npx eslint .`, `npx next build`.
- Images relues une à une, puis lien partagé dans WhatsApp après mise en ligne.

## Arrêt

- Si la FFBB refuse aussi Railway pour les images : garder les initiales et copier les logos pendant la synchro, dans un plan séparé.
