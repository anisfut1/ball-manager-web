# Ball Manager — Design System (MASTER)

> **Refonte v3 (2026-12-03), « le tableau d'affichage ».** Ce qui suit est remplacé sur ces points :
> neutres froids (`#f3f4f7`, encre `#0b1220`), blocs nuit (`--night*`, classes `.board` et `.night-scope`)
> pour la barre latérale, le prochain match et le score ; une seule famille, Archivo variable
> (chiffres en largeur 78 %, noms d'équipe du tableau en capitales étroites `.team-caps`) ;
> mouvement à ressort (`--ease-spring`, 650 ms) pour les entrées, pressions, onglets et le compte à rebours ;
> squelettes avec reflet, en-têtes floutés. Les valeurs font foi dans `src/app/globals.css`.


> Source de vérité visuelle de ball-manager-web (et de ball-manager-app, `src/design/*`).
> Tokens : `src/app/globals.css`. Primitives : `src/components/ui/*`. Shell : `src/components/shell/*`.
> Méthode : [unslop](https://github.com/heydamir/unslop) de Damir Sokolovsky (@heydamir), CC BY 4.0.
> Refonte du 2026-12-01 : remplace l'ancien système « sport-tech éditorial » (serif + glow + cartes 4D).

## 1. Direction : « la feuille de match »

- **Produit.** Ball Manager fait tourner un club de basket amateur : matchs synchronisés avec la FFBB,
  tables de marque, convocations, présences, dérogations, pour les dirigeants, les coachs et les familles.
- **Caractère.** Direct, exact, de bord de terrain.
- **Univers.** Le gymnase du samedi et sa paperasse : feuille de marque e-Marque, tableau d'affichage,
  convocation punaisée. Papier blanc, encre, cases, chiffres très lisibles.
- **Moments.** Seuls deux endroits reçoivent la richesse : le **score** (tableau d'affichage encre,
  chiffres condensés : `features/matches/detail/Scoreboard.tsx`) et la **feuille de table** (postes et cases).
- **Signature.** La **case de feuille de marque** (`.sheet-box`, `OutcomeBox`) : V/D d'un résultat,
  présence, tâche cochée, poste pourvu. Nulle part ailleurs.

## 2. Règles

| Sujet | Règle |
|---|---|
| Neutres | Fond `#F5F5F3`, carte `#FFFFFF`, relief `#EEEEEB`, filet = encre à 8 % (14 % pour les champs) |
| Texte | Principal `#18181A`, secondaire `#56564F`, discret `#6E6E67`. Trois rôles, pas plus |
| Accent | Couleur du club (`club.accentColor`). Repli : orange ballon `#B8460F`. Seulement sur l'action principale, la sélection, un chiffre clé |
| Sémantique | Succès `#16794A`, alerte `#9A5A0A`, danger `#C2331F`, info `#2C5F93`. Toujours avec un libellé |
| Type | IBM Plex Sans 400/500 (600 rare). IBM Plex Sans Condensed pour scores, heures, rangs (`type-numeric`). Pas de serif, pas de capitales espacées, pas de lettrage négatif sous 16 px |
| Tailles | 12, 13, 14, 15 (corps), 18, 24, 32. Score 48 à 72 |
| Rayons | 6 (badge, case), 8 (bouton, champ), 12 (carte), 16 (feuille, panneau) |
| Profondeur | Surface + filet. Ombre `0 1px 2px` 5 % sur les cartes, `0 8px 24px` 8 % sur ce qui flotte. Aucun glow, aucun dégradé de teinte, aucun flou |
| Icônes | lucide, 16 px (nav, listes) ou 18 px (boutons), trait 1,5, couleur du texte. Jamais de médaillon |
| Mouvement | `cubic-bezier(0.22, 1, 0.36, 1)`, 120/160/320 ms. Rien ne boucle. Entrée = fondu + 8 px, une fois |
| Copy | Le titre nomme le contexte (date, page), pas de salutation. Pas de `!`, pas de tiret cadratin, pas de point final sur titres, boutons, libellés. Tutoiement côté licenciés, vouvoiement côté club |

## 3. Le logo BM et la page d'accueil publique

Décidé le 31/12/2026 (plans [32](../../design-plans/32-page-d-accueil-publique.md) et [37](../../design-plans/37-logo-anime-app.md)).

**Le logo.** Les traits orange du B sont ceux d'un ballon de basket ; l'animation le raconte. Orange `#FF6A1A` pour le logo
seulement (l'accent de l'interface reste `#B8460F`). Lettres `#1D1D1F` sur clair, blanches sur `#111111`. Jamais recoloré aux
couleurs d'un club, ni incliné, ni ombré.

**La page d'accueil** (`src/features/landing/`) a son style à elle, qui n'en sort pas :

| Sujet | Règle |
|---|---|
| Intention | Sobre et haut de gamme : beaucoup de blanc, une idée par écran. Ne doit pas ressembler à une page fabriquée par une IA |
| Couleurs | Fond `#FBFBFD` vers `#F5F5F7`, texte `#1D1D1F`, secondaire `#6E6E73`. L'orange : le logo, une lueur derrière le club, et l'exemple d'écran de l'app dans le téléphone |
| Texte | Inter, 600 pour les titres, lettres serrées. Titres en minuscules, terminés par un point. Vouvoiement |
| Verre | Barre, capsule du club, légende de la photo. Clair sur fond clair ; sombre (`rgb(18 15 13 / .58)`) sur photo, pour un texte à 4,5:1 au moins. Opaque si l'appareil réduit la transparence |
| Photo | Une seule, un vrai terrain. Le ballon porte le BM à l'encre noire des coutures, grain du cuir visible : jamais un autocollant |
| Mouvement | Le logo, une fois par visite, rejoué si on le touche. Rien d'autre ne bouge |
| Écarté | Trop d'orange, grands aplats noirs, titres en capitales, trois colonnes d'arguments, scores et résultats |

## 4. À ne pas réintroduire

Hors page d'accueil publique (§3) :

Glow, halos, orbes, bulles « verre », motif de terrain, dégradés de couleur, `backdrop-blur`,
sur-titres en capitales, médaillons d'icône, cartes qui se soulèvent au survol, shimmer, cobalt `#2F5BFF`.
