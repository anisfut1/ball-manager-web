import { ShieldCheck } from "lucide-react";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { AdminSection } from "@/features/admin/AdminSection";
import { StatsGroups } from "@/features/admin/StatsGroups";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";

/**
 * Suivi des statistiques e-Marque (retour du club, 2026-10-06 : « je veux
 * un process clair... pas au hasard ») : un état par match joué, ce qui
 * demande une action d'abord. Source : `GET /v1/clubs/:clubId/emarque-tracking`.
 */
export default async function StatsTrackingPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const matches = await api.emarqueTracking.list(club.id);

  return (
    <PageContainer width="default">
      <AdminSection
        clubSlug={clubSlug}
        section="suivi"
        active="stats"
        counts={suiviTabCounts(club.id)}
        description="Les feuilles e-Marque arrivent toutes seules. Seuls les matchs « À vérifier » ont besoin de vous."
      />
      {matches.length === 0 ? (
        <EmptyState icon={<ShieldCheck />} title="Aucun match joué cette saison" description="Les matchs apparaîtront ici dès qu'ils seront joués" />
      ) : (
        <StatsGroups matches={matches} clubId={club.id} clubSlug={clubSlug} />
      )}
    </PageContainer>
  );
}
