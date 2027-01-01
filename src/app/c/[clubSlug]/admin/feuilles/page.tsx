import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { part } from "@/lib/api/part";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { SheetsBoard } from "@/features/admin/SheetsBoard";
import { listSheetsToCheck, listSheetsToCollect, listSheetTracking } from "@/features/admin/suivi";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";

/** Feuilles de match : à récupérer dans FBI (US-01 à US-04), à vérifier, et l'état de chacune. Admins du club (HY-07). */
export default async function MatchSheetsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [toCollect, toCheck, tracking] = await Promise.all([part(listSheetsToCollect(club.id)), part(listSheetsToCheck(club.id)), part(listSheetTracking(club.id))]);

  return (
    <PageContainer width="wide">
      <AdminSection clubSlug={clubSlug} section="suivi" active="feuilles" counts={suiviTabCounts(club.id)} description="Feuilles de match et statistiques" />
      <SheetsBoard clubId={club.id} clubSlug={clubSlug} toCollect={toCollect} toCheck={toCheck} tracking={tracking} />
    </PageContainer>
  );
}
