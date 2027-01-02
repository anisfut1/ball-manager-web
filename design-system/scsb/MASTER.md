# Ball Manager : l'apparence (MASTER)

> **Direction du 31/12/2026 (plan [38](../../design-plans/38-refonte-app-et-site.md)).** Remplace « la feuille de match » et « le
> tableau d'affichage » : plus de bloc bleu nuit, plus de bordure de carte, plus d'orange sur les boutons.
>
> - **Ici : l'apparence** (couleurs, texte, formes, logo). Les valeurs font foi dans `src/app/globals.css`.
> - **Les comportements** (modèle de page, filtre, confirmation, messages, mots, dates, états) : [`REGLES_UI.md`](../REGLES_UI.md), pour le site **et** l'application.
> - **Pourquoi ces choix, et le détail de chaque écran** (essais refusés, podium, mesures) : [`CHOIX.md`](../CHOIX.md), base commune avec l'application.
> - L'application : `docs/DIRECTION_ARTISTIQUE.md` de `ball-manager-app`, mêmes choix.
>
> Refonte en cours sur la branche `claude/refonte-da`, mise en ligne en une fois. Un écran pas encore repris porte les nouvelles couleurs, pas encore la nouvelle disposition.

## 1. L'idée

- **Produit.** Ball Manager fait tourner un club de basket amateur : matchs synchronisés avec la FFBB, tables de marque, convocations, présences, dérogations, pour les dirigeants, les coachs et les familles.
- **Caractère.** Sobre, clair, soigné. Beaucoup de blanc, une idée par bloc. On doit trouver sa réponse en un regard, au bord du terrain.
- **À éviter.** Tout ce qui ressemble à une page fabriquée par une IA : décor, icônes partout, dégradés, slogans.

## 2. Règles

| Sujet | Règle | Où |
|---|---|---|
| Fond | Blanc cassé `#F5F5F7` | `--background` |
| Carte | Blanche, **sans bordure ni ombre**, coins 26. Un moment fort (prochain match, score, bilan) : coins 32 | `.surface-card`, `.board` |
| Texte | Principal `#1D1D1F`, secondaire `#5F5F64`, discret `#6E6E73`. Trois tons, pas plus | `--foreground`, `--muted-foreground`, `--subtle-foreground` |
| Action principale | **Noire**, une seule par bloc. Les autres grises. Rouge si c'est définitif | `Button` |
| Couleur du club | Rare : blason, pastille de nombre, « on attend ta réponse », lueur derrière **un** bloc par page (une carte, ou le score d'une fiche de match). Jamais un bouton, un onglet ou un interrupteur. Assombrie si besoin pour 4,5:1 | `src/lib/ui/accent.ts`, `.club-glow` |
| États | Un point et un mot, sans étiquette. Vert `#1D7A4B`, ambre `#8F5608`, rouge `#C2331F` | `StatusBadge` |
| Victoire, défaite | Pastille noire, pastille grise. Le mot « Victoire » reste vert. Le score perdant est en gris discret | `.sheet-box`, `MatchScore` |
| Texte (police) | Inter, une seule famille. 600 pour les titres, lettres serrées ; chiffres de même largeur. Jamais de capitales | `.type-*` |
| Formes | Boutons, filtres, barres : tout ronds. Champ 18, menu 22, panneau 32 | `--radius-*` |
| Verre | Ce qui flotte au-dessus de la page : barre du bas, menu de gauche, barre du haut sur ordinateur, sélecteur de pages sœurs, message. Opaque si l'appareil réduit la transparence | `surface-glass`, `surface-floating` |
| Or, argent, cuivre | Le podium des tables, seulement : verre teinté sur fond calme. Jamais d'aluminium ni de motif derrière. Version basse en tête de la page Tables | `podium.module.css` |
| Poste de table | Visage de 50, prénom et poste dessous, quatre de front. Le sien : rond noir. Libre : pointillé et « + » | `PostTile` |
| Affiche du prochain match | Posée sur la photo, sans cadre : le bas de l'image s'assombrit, le ballon reste toujours visible. Deux logos de 56 sur blanc, « vs » | `NextMatchCard` |
| Chiffres d'une séance ou d'un match | Côte à côte, 34, un filet entre eux ; zéro en gris ; le mot dessous. Jamais une carte par chiffre | `CountsRow` |
| Présence dans un tableau | Rond : ✓ sur noir, R ambre, A rouge, ? en creux. La lettre suffit sans la couleur | `AttendanceHistory` |
| Étapes d'une tâche | Rond de 28 : numéro sur gris, ✓ sur noir quand c'est fait. Dans un parcours, trois traits en haut de l'écran | `MatchTeamLifePanel`, `StepBars`, `StepFoot` |
| Choisir dans une liste | Rond de 26 à droite : ✓ sur noir, ou filet gris | `Mark` |
| Choisir plusieurs équipes | Tuiles de 54 de haut, noires quand elles sont choisies, un mot dessous si besoin (« principale », « aussi ») | `TeamTiles`, `TeamGrid` |
| Lire puis changer | Une fiche ou un réglage se lit ; chaque ligne ouvre son panneau, avec un seul « Enregistrer » | `RowLine`, `FormSheet` |
| Avancement | Barre noire sur gris de 6 de haut, la phrase dessous ; un seul concerné : un état | `CoachTasksManager` |
| Champ | Filet gris sur fond blanc ; sur une carte blanche seule (connexion, compte) : fond gris, sans filet, 54 de haut. Le nom au-dessus, « (facultatif) » si besoin, jamais d'astérisque | `Input variant="soft"` |
| Icônes | lucide, trait 1,8, couleur du texte. Une icône seulement si elle aide à trouver | |
| Mouvement | Discret, moins de 0,35 s. Rien ne se soulève au survol. Rien ne boucle, sauf une attente : le gris de chargement, le logo au reflet après 0,5 seconde (`SlowLogo`) et l'anneau des boutons (`Ring`) | `globals.css` |

## 3. Le logo BM et la page d'accueil publique

Décidé le 31/12/2026 (plans [32](../../design-plans/32-page-d-accueil-publique.md) et [37](../../design-plans/37-logo-anime-app.md)).

**Le logo.** Les traits orange du B sont ceux d'un ballon de basket ; l'animation le raconte. Orange `#FF6A1A` pour le logo
seulement (l'accent de l'interface reste `#B8460F`). Lettres `#1D1D1F` sur clair, blanches sur `#111111`. Jamais recoloré aux
couleurs d'un club, ni incliné, ni ombré.

**La page d'accueil** (`src/features/landing/`) a donné le ton à tout le site. Ce qui lui reste propre :

| Sujet | Règle |
|---|---|
| Intention | Sobre et haut de gamme : beaucoup de blanc, une idée par écran. Ne doit pas ressembler à une page fabriquée par une IA |
| Couleurs | Fond `#FBFBFD` vers `#F5F5F7`, texte `#1D1D1F`, secondaire `#6E6E73`. L'orange : le logo, une lueur derrière le club, et l'exemple d'écran de l'app dans le téléphone |
| Texte | Inter, 600 pour les titres, lettres serrées. Titres en minuscules, terminés par un point. Vouvoiement |
| Verre | Barre, capsule du club, légende de la photo. Clair sur fond clair ; sombre (`rgb(18 15 13 / .58)`) sur photo, pour un texte à 4,5:1 au moins. Opaque si l'appareil réduit la transparence |
| Photo | Un vrai terrain. Reprise ailleurs pour un seul usage : le prochain match, sur l'accueil d'une personne. Le ballon porte le BM à l'encre noire des coutures, grain du cuir visible : jamais un autocollant |
| Mouvement | Le logo, une fois par visite, rejoué si on le touche. Rien d'autre ne bouge |
| Écarté | Trop d'orange, grands aplats noirs, titres en capitales, trois colonnes d'arguments, scores et résultats |

## 4. À ne pas réintroduire

La liste des essais refusés, avec leur raison, est dans [`CHOIX.md`](../CHOIX.md) §1 et §2. En bref : Bloc bleu nuit, bouton de la couleur du club, bordure autour des cartes, étiquette colorée pour un état, carte qui se soulève au survol,
capitales, médaillon d'icône, dégradé de couleur, une deuxième police, une rangée de filtres à faire glisser.

## Images de partage et page hors ligne (plan 40)

Fond `#fbfbfd` vers `#ececf0`, encre `#1c1c1e`, gris `#63636a`, Inter 500 et 600. Blason dans un rond blanc de 168 px (220 sur le club et l'équipe), filet `#ececf0`. **Pas d'ombre floue** : elle quadruple le temps de dessin. Score de 128 px, 104 dès qu'un côté a trois chiffres. La page hors ligne reprend ces couleurs, sans dépendre d'une police téléchargée.
