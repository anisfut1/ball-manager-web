import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { part } from "@/lib/api/part";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { IssuesGroups } from "@/features/admin/IssuesGroups";
import { listDismissedIssues, listPlanningIssues, listSheetsToCheck } from "@/features/admin/suivi";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";

/** Anomalies à traiter. Une anomalie retirée revient si la situation change (match déplacé, nouveau conflit). */
export default async function IssuesPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [issues, dismissed, sheets] = await Promise.all([listPlanningIssues(club.id), listDismissedIssues(club.id), part(listSheetsToCheck(club.id))]);
  const errors = issues.filter((issue) => issue.severity === "error").length;
  const totals = [errors ? `${errors} à corriger` : null, issues.length > errors ? `${issues.length - errors} à vérifier` : null].filter(Boolean).join(", ");

  return (
    <PageContainer width="wide">
      <AdminSection clubSlug={clubSlug} section="suivi" active="issues" counts={suiviTabCounts(club.id)} description={totals || "Ce qui se gêne ou ne correspond pas"} />
      <IssuesGroups issues={issues} dismissed={dismissed} sheetsToCheck={sheets?.length ?? null} clubId={club.id} clubSlug={clubSlug} timeZone={club.timezone} />
    </PageContainer>
  );
}
