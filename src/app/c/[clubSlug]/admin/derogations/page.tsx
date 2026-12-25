import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { listClubDerogations } from "@/features/admin/suivi";
import { suiviTabCounts } from "@/features/admin/suivi-tab-counts";
import { CheckDerogationsButton } from "@/features/admin/CheckDerogationsButton";
import { DerogationsList } from "@/features/admin/DerogationsList";
import { lastCheckLabel } from "@/features/admin/derogation-groups";

/**
 * "je veux un bouton global qui check toutes les demandes, pas match par
 * match" — liste toutes les dérogations FBI connues du club (dernier état
 * enregistré par le job `check_all_derogations`, déclenché ici ou depuis
 * Intégrations → FBI), chacune liée à son match FFBB correspondant. FFBB
 * reste la seule source des matchs.
 *
 * Depuis 2026-09-27 ("je veux le faire via loutil"), une dérogation "En
 * Cours" attendant une décision DU CLUB (badge "Action requise") peut être
 * acceptée/refusée RÉELLEMENT depuis cette page (voir
 * `RespondToDerogationAction`) — ÉCRIT sur FBI/FFBB, jamais annulable
 * depuis cet outil une fois confirmé.
 */
export default async function DerogationsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);

  const derogations = await listClubDerogations(club.id);

  return (
    <PageContainer width="default">
      <AdminSection
        clubSlug={clubSlug}
        section="suivi"
        active="derogations"
        counts={suiviTabCounts(club.id)}
        description={`Acceptez ou refusez ici les demandes marquées « Action requise » : la réponse part réellement à la FFBB et n'est jamais annulable depuis cet outil.${lastCheckLabel(derogations)}`}
        actions={<CheckDerogationsButton clubId={club.id} />}
      />
      <DerogationsList clubId={club.id} matchBasePath={`/c/${clubSlug}/matchs`} derogations={derogations} />
    </PageContainer>
  );
}
