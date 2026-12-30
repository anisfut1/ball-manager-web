import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicClub } from "@/lib/api/publicTables";
import { getPublicPlayer, type PublicPlayerProfileDto } from "@/lib/api/publicMatches";
import { getPublicVisit } from "@/lib/api/publicViewer";
import { ApiError } from "@/lib/api/client";
import { PageContainer, BackButton } from "@/components/ui/PageHeader";
import { PageViewer } from "@/features/public/PageViewer";
import { PublicPlayerProfile } from "@/features/public-players/PublicPlayerProfile";

/** Page de personnes : ni indexée ni suivie (pas de Disallow dans robots.txt, sinon les robots ne liraient pas ce noindex). */
export const metadata: Metadata = { title: "Fiche joueur", robots: { index: false, follow: false } };

/** Fiche joueur publique, sans compte (retour du club, 2026-10-08) — voir ball-manager-back `GET /v1/public/clubs/:clubSlug/players/:licencieId`. */
export default async function PublicPlayerPage({ params, searchParams }: { params: Promise<{ clubSlug: string; licencieId: string }>; searchParams: Promise<{ equipe?: string | string[] }> }) {
  const [{ clubSlug, licencieId }, { equipe }] = await Promise.all([params, searchParams]);

  const { proof, viewer } = await getPublicVisit(clubSlug);
  let club;
  let profile: PublicPlayerProfileDto;
  try {
    [club, profile] = await Promise.all([getPublicClub(clubSlug), getPublicPlayer(clubSlug, licencieId, proof)]);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  return (
    <PageContainer width="default" className="gap-6">
      {typeof equipe === "string" ? <BackButton href={`/public/${clubSlug}/equipes/${encodeURIComponent(equipe)}?vue=effectif`} label="Retour à l'équipe" /> : <BackButton href={`/public/${clubSlug}/matchs`} label="Retour aux matchs" />}
      <PageViewer viewer={viewer} />
      <PublicPlayerProfile profile={profile} clubName={club.name} matchBasePath={`/public/${clubSlug}/matchs`} />
    </PageContainer>
  );
}
