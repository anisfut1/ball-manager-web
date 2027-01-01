import { UsersRound } from "lucide-react";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { DEROGATION_REQUEST_ROLES, isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PageContainer } from "@/components/ui/PageHeader";
import { ListHeader } from "@/components/ui/ListHeader";
import { sectionTabs } from "@/components/shell/club-sections";
import { RequestSections } from "@/features/derogation-requests/RequestList";
import { NO_COORDINATOR_MESSAGE } from "@/features/derogation-requests/RequestWizard";

/**
 * Dérogations internes (retour du club, 2026-10-01) : le coach demande, le
 * coordinateur traite. Inbox du coordinateur ou suivi du coach selon les
 * droits renvoyés par ball-manager-back (`context.canManage`). Distinct des
 * dérogations officielles FBI (/admin/derogations).
 */
export default async function DerogationRequestsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, DEROGATION_REQUEST_ROLES);
  const [context, list] = await Promise.all([api.derogationRequests.context(club.id), api.derogationRequests.list(club.id, { limit: 200 })]);
  const base = `/c/${clubSlug}/derogations`;
  const manager = context.canManage;

  return (
    <PageContainer width="wide" className="gap-6">
      <ListHeader
        title="Matchs"
        tabs={sectionTabs(clubSlug, "matchs", "derogations", club.roles)}
        description={
          manager
            ? "Les demandes des coachs. Tu t'occupes des démarches officielles"
            : "Changer la date, l'heure ou la salle d'un match"
        }
      />

      {!context.coordinatorsConfigured ? (
        <Notice
          tone="warning"
          action={
            isClubAdmin(club.roles) ? (
              <ButtonLink href={`/c/${clubSlug}/joueurs`} size="sm" variant="secondary" icon={<UsersRound />}>
                Désigner un coordinateur
              </ButtonLink>
            ) : undefined
          }
        >
          {NO_COORDINATOR_MESSAGE}
        </Notice>
      ) : null}

      <RequestSections requests={list.requests} manager={manager} canCreate={context.canCreate} timezone={context.timezone} basePath={base} source={{ kind: "club", clubId: club.id }} now={new Date().toISOString()} />
    </PageContainer>
  );
}
