import type { Metadata } from "next";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { ConnectionsBoard } from "@/features/admin/ConnectionsBoard";
import { connections } from "@/features/admin/connections";
import { getServicesStatus, listSheetTracking } from "@/features/admin/suivi";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";

export const metadata: Metadata = { title: "Connexions" };

/** D'où viennent les données du club et si tout tourne : FFBB, FBI, ordinateur du club, feuilles, rappels, dernières mises à jour. */
export default async function ConnectionsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [integrations, services, tracking, runs] = await Promise.all([part(api.integrations.get(club.id)), part(getServicesStatus(club.id)), part(listSheetTracking(club.id)), part(api.integrations.syncRuns(club.id))]);
  const now = new Date().toISOString();

  return (
    <PageContainer width="wide" className="gap-6">
      <AdminSection clubSlug={clubSlug} section="reglages" active="integrations" counts={settingsTabCounts(club.id)} description="Tout se met à jour seul" />
      <ConnectionsBoard clubId={club.id} clubSlug={clubSlug} rows={connections({ integrations, services, tracking, now })} ffbb={integrations?.ffbb ?? null} runs={runs} now={now} timeZone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
