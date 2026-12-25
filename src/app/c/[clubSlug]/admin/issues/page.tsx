import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { IssuesGroups, IssuesTotals } from "@/features/admin/IssuesGroups";
import { listDismissedIssues, listIssuesToHandle } from "@/features/admin/suivi";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";

/** Anomalies à traiter. Une anomalie retirée revient si la situation change (match déplacé, nouveau conflit). */
export default async function IssuesPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [issues, dismissed] = await Promise.all([listIssuesToHandle(club.id), listDismissedIssues(club.id)]);

  return (
    <PageContainer width="default">
      <AdminSection
        clubSlug={clubSlug}
        section="suivi"
        active="issues"
        counts={suiviTabCounts(club.id)}
        description="Ce qui demande une action, le plus proche d'abord. Retirez une anomalie quand elle est traitée ou sans objet : elle reviendra seulement si la situation change."
        meta={issues.length > 0 ? <IssuesTotals issues={issues} /> : null}
      />
      <IssuesGroups issues={issues} dismissed={dismissed} clubId={club.id} clubSlug={clubSlug} timeZone={club.timezone} />
    </PageContainer>
  );
}
