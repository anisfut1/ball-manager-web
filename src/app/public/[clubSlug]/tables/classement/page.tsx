import type { Metadata } from "next";
import { getTableLeaderboard } from "@/lib/api/publicTables";
import { getPublicViewer, getPublicViewerProof } from "@/lib/api/publicViewer";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { ReducedNamesNote } from "@/features/public/ReducedNamesNote";
import { TableLeaderboard } from "@/features/tables/TableLeaderboard";

/** Page de personnes : ni indexée ni suivie (pas de Disallow dans robots.txt, sinon les robots ne liraient pas ce noindex). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Classement des tables de marque, visible de tous sans identification (retour du club, 2026-10-08).
 * Lien vers une fiche seulement pour un membre reconnu par l'API : pour un anonyme,
 * l'identifiant d'un mineur est aléatoire et mène à une 404.
 */
export default async function PublicTableLeaderboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const [proof, viewer] = await Promise.all([getPublicViewerProof(clubSlug), getPublicViewer(clubSlug)]);
  const leaderboard = await getTableLeaderboard(clubSlug, proof);

  return (
    <PageContainer width="default">
      <PageHeader back={{ href: `/public/${clubSlug}/tables`, label: "Tables de marque" }} title="Classement" description="Tables tenues cette saison, matchs passés" />
      <ReducedNamesNote viewer={viewer} />
      <TableLeaderboard leaderboard={leaderboard} playerBasePath={viewer?.isMember ? `/public/${clubSlug}/joueurs` : undefined} />
    </PageContainer>
  );
}
