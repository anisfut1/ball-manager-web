import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { loadPublicClub } from "@/lib/api/publicPages";
import type { PublicClubDto } from "@/lib/api/publicTables";
import { shareMetadata } from "@/features/share/share-metadata";
import { ApiError } from "@/lib/api/client";
import { PublicShell } from "@/components/public/PublicShell";
import { getPublicVisit } from "@/lib/api/publicViewer";
import { isKnownVisitor } from "@/features/public/known-visitor";
import { appStoreId } from "@/config/ios-app";
import { SITE_URL } from "@/config/site";

/**
 * Titre « … · Club » de toutes les pages du club, et manifeste PWA : l'application installée s'ouvre sur l'accueil de CE club.
 * `noindex` PAR DÉFAUT : seules les pages qui le lèvent (résultats, matchs) vont dans Google. Une page ajoutée
 * demain reste donc cachée tant qu'on ne décide pas l'inverse.
 */
export async function generateMetadata({ params }: { params: Promise<{ clubSlug: string }> }): Promise<Metadata> {
  const { clubSlug } = await params;
  // Smart App Banner de Safari (seulement quand l'app est publiée) : « Ouvrir » si installée, sinon App Store.
  const appId = appStoreId();
  const club = await loadPublicClub(clubSlug).catch(() => null);
  return {
    ...(club
      ? {
          title: { default: club.name, template: `%s · ${club.name}` },
          ...shareMetadata({ title: club.name, description: `Matchs, résultats et classements de ${club.name}.`, url: `/public/${club.slug}`, image: `/public/${club.slug}/partage` }),
        }
      : {}),
    robots: { index: false, follow: false },
    manifest: `/public/${encodeURIComponent(clubSlug)}/manifest.webmanifest`,
    ...(appId ? { itunes: { appId, appArgument: `${SITE_URL}/public/${encodeURIComponent(clubSlug)}/accueil` } } : {}),
  };
}

/**
 * Layout commun de l'espace public sans compte : résout le club une fois
 * (404 si slug inconnu/suspendu) et pose le shell public (onglets + barre
 * du bas, retour du club, 2026-10-01). Volontairement HORS de
 * `/c/[clubSlug]` : `/public` est listé dans `PUBLIC_PATHS` (src/config/site.ts).
 */
export default async function PublicClubLayout({ children, params }: { children: ReactNode; params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  let club: PublicClubDto;
  try {
    club = await loadPublicClub(clubSlug);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  const [known, { viewer }] = await Promise.all([isKnownVisitor(), getPublicVisit(clubSlug)]);
  return (
    <PublicShell clubSlug={clubSlug} known={known} viewer={viewer} club={{ name: club.name, logoUrl: club.logoUrl, accentColor: club.accentColor }}>
      {children}
    </PublicShell>
  );
}
