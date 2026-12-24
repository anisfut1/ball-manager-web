import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { TeamsManager } from "@/features/admin/TeamsManager";

/**
 * Gestion des équipes (demande du club, voir docs/TEAMS.md côté
 * ball-manager-back) : créer/renommer/reclasser/activer une équipe AVANT
 * même tout engagement FFBB confirmé (catégories encore en phase de
 * brassage en 2026-2027).
 */
export default async function ClubTeamsAdminPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const teams = await api.clubs.teams(club.id);

  return (
    <PageContainer width="wide">
      <AdminSection clubSlug={clubSlug} section="reglages" active="teams" description="Les équipes du club. La FFBB les reconnaît par leur catégorie, leur sexe et leur numéro : vous pouvez changer leur nom sans risque." />
      <TeamsManager clubId={club.id} teams={teams} />
    </PageContainer>
  );
}
