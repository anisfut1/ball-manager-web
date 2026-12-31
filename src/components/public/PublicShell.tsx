import type { ReactNode } from "react";
import { ClubLogo } from "@/components/ui/Logo";
import { StoreBadges } from "@/components/brand/StoreBadges";
import { clubAccentStyle } from "@/lib/ui/accent";
import { PublicIdentityProvider } from "@/features/public/PublicIdentityProvider";
import { PwaReconnectNotice } from "@/features/pwa/PwaReconnectNotice";
import { PublicSessionSync } from "@/features/public/PublicSessionSync";
import type { PublicViewer } from "@/lib/api/publicViewerState";
import { PublicAccountChip } from "./PublicAccountChip";
import { PublicFooter } from "./PublicFooter";
import { PageTransition } from "@/components/motion/PageTransition";
import { PublicBottomNav, PublicTopTabs } from "./PublicNav";

/**
 * Cadre de l'espace public sans compte (/public/{slug}/...) : identité et
 * couleur du club, menu selon les droits (en-tête ≥ lg,
 * barre du bas en dessous), identité par lien personnel partagée par tous
 * les onglets. Aucune action d'administration ici.
 */
export function PublicShell({ clubSlug, known, viewer, club, children }: { clubSlug: string; /** Déjà reconnu sur ce navigateur (marqueur, pas une preuve). */ known: boolean; /** État de connexion lu par le serveur ; `null` : inconnu. */ viewer: PublicViewer | null; club: { name: string; logoUrl: string | null; accentColor: string | null }; children: ReactNode }) {
  return (
    <PublicIdentityProvider clubSlug={clubSlug} club={{ name: club.name, logoUrl: club.logoUrl }} viewer={viewer} known={known}>
      <PublicSessionSync />
      <div style={clubAccentStyle(club.accentColor)} className="accent-scope flex min-h-full flex-1 flex-col">
        <a
          href="#main"
          className="sr-only z-[80] rounded-md bg-surface-raised px-4 py-2 text-sm font-medium shadow-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Aller au contenu
        </a>
        <header style={{ viewTransitionName: "site-header" }} className="night-scope night-glass sticky top-0 z-30">
          <div className="mx-auto flex h-[var(--topbar-height)] w-full max-w-[var(--content-wide)] items-center gap-3 px-4 sm:px-6 lg:gap-8 lg:px-10">
            <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none">
              <ClubLogo name={club.name} src={club.logoUrl} size="sm" />
              <p className="min-w-0 truncate text-[15px] font-medium text-foreground">{club.name}</p>
            </div>
            <PublicTopTabs clubSlug={clubSlug} known={known} />
            <div className="flex items-center gap-2 lg:ml-auto">
              <PublicAccountChip known={known} />
            </div>
          </div>
        </header>
        <PwaReconnectNotice />
        {/* Place de la barre du bas (téléphone) : après le pied de page, pas entre lui et la page. */}
        <div className="pb-safe-nav flex flex-1 flex-col lg:pb-0">
          <main id="main" tabIndex={-1} className="flex flex-1 flex-col overflow-x-clip outline-none">
            <PageTransition>{children}</PageTransition>
          </main>
          <PublicFooter badges={<StoreBadges />} />
        </div>
        <PublicBottomNav clubSlug={clubSlug} known={known} />
        <div id="overlay-root" />
      </div>
    </PublicIdentityProvider>
  );
}
