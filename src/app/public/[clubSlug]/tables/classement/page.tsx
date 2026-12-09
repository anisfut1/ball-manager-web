import { getTableLeaderboard } from "@/lib/api/publicTables";
import { getPublicViewerProof } from "@/lib/api/publicViewer";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { TableLeaderboard } from "@/features/tables/TableLeaderboard";

/** Classement des tables de marque, visible de tous sans identification (retour du club, 2026-10-08). */
export default async function PublicTableLeaderboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const viewer = await getPublicViewerProof(clubSlug);
  const leaderboard = await getTableLeaderboard(clubSlug, viewer);

  return (
    <PageContainer width="default">
      <PageHeader back={{ href: `/public/${clubSlug}/tables`, label: "Tables de marque" }} title="Classement" description="Tables tenues cette saison, matchs passés" />
      <TableLeaderboard leaderboard={leaderboard} playerBasePath={`/public/${clubSlug}/joueurs`} />
    </PageContainer>
  );
}
