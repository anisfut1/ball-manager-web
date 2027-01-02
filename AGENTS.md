<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Ce projet

Lire `docs/SUIVI.md` avant de commencer : état des chantiers, décisions à respecter, liens avec l'API et l'app. Le tenir à jour dans la même PR que le travail.

**La documentation fait partie de chaque chantier, sans attendre qu'on la demande.** Dans la même PR, mettre à jour ou créer :
- la partie technique : `ARCHITECTURE.md`, `docs/FONCTIONNALITES.md`, ou le document du sujet ;
- **avant toute maquette ou tout changement d'écran, lire `design-system/REGLES_UI.md`** , puis `design-system/CHOIX.md` (ce que le club a retenu, ce qu'il a refusé, chaque écran et ses mesures : base commune avec l'application) ; cocher la liste des règles dans la PR : une même action se fait, se dit et se montre de la même façon partout ;
- la direction artistique, dès qu'un écran, une couleur, un texte ou un mouvement change : `design-system/scsb/MASTER.md` ;
- le suivi : `docs/SUIVI.md` (état, décisions, reste à faire) et le statut du plan.

Chaque document est propre à ce dépôt et renvoie vers l'API et l'app quand le sujet les touche.

Ce dépôt est public : aucun nom, email, secret ni faille non corrigée.
