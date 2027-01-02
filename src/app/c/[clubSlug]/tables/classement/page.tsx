import { requireClubContext } from "@/lib/tenancy/club-context";
import { hasAnyRole } from "@/lib/permissions/roles";
import { loadClubLeaderboard } from "@/features/tables/club-leaderboard";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { leaderboardSummary, TableLeaderboard } from "@/features/tables/TableLeaderboard";

/** Classement des tables de marque, espace club — même données que l'espace public (visible de tous, retour du club 2026-10-08). */
export default async function TableLeaderboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubContext(clubSlug);
  // Ouvert à tout le club : le retour mène à une page que la personne peut ouvrir.
  const canTables = hasAnyRole(club.roles, ["club_admin", "responsable_tables"]);
  const leaderboard = await loadClubLeaderboard(clubSlug);

  return (
    <PageContainer width="default">
      <PageHeader back={canTables ? { href: `/c/${clubSlug}/tables`, label: "Tables de marque" } : { href: `/c/${clubSlug}/dashboard`, label: "Accueil" }} title="Classement des tables" description={leaderboardSummary(leaderboard)} />
      <TableLeaderboard leaderboard={leaderboard} playerBasePath={`/c/${clubSlug}/joueurs`} />
    </PageContainer>
  );
}
