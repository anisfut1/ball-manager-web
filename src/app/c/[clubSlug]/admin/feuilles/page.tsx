import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";
import { MatchSheetsToCollect } from "@/features/match-sheets/MatchSheetsToCollect";

/** Feuilles e-Marque à récupérer dans FBI (US-01 à US-04), réservé aux admins du club (HY-07). */
export default async function MatchSheetsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const matches = await api.matchSheets.toCollect(club.id);

  return (
    <PageContainer width="default">
      <AdminSection
        clubSlug={clubSlug}
        section="suivi"
        active="feuilles"
        counts={suiviTabCounts(club.id)}
        description="Dans FBI, cherchez par dates sans choisir de division, téléchargez seulement les feuilles listées ici, puis déposez tous les ZIP d'un coup."
      />
      <MatchSheetsToCollect clubId={club.id} clubSlug={clubSlug} matches={matches} />
    </PageContainer>
  );
}
