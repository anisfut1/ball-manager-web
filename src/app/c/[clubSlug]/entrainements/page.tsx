import type { Metadata } from "next";
import { CalendarRange } from "lucide-react";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { ButtonLink } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageHeader";
import { sectionTabs } from "@/components/shell/club-sections";
import { ListHeader } from "@/components/ui/ListHeader";
import { ClubTrainingsApp } from "@/features/team-life/ClubTrainingsApp";
import { teamDisplayName } from "@/features/team-life/labels";
import { TEAM_LIFE_MANAGER_ROLES } from "@/features/team-life/roles";

export const metadata: Metadata = { title: "Entraînements" };

/** Entraînements (Vie d'équipe, Lot 1) : planifier les créneaux, suivre les réponses, annuler / modifier une séance. */
export default async function ClubTrainingsPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ equipe?: string; seance?: string; vue?: string }> }) {
  const [{ clubSlug }, query] = await Promise.all([params, searchParams]);
  const club = await requireAnyClubRoleContext(clubSlug, TEAM_LIFE_MANAGER_ROLES);
  const teams = (await api.clubs.teams(club.id)).filter((t) => t.active).map((t) => ({ id: t.id, name: teamDisplayName(t) }));
  return (
    <PageContainer className="gap-6">
      <ClubTrainingsApp clubId={club.id} clubSlug={clubSlug} timezone={club.timezone} teams={teams} initialTeamId={query.equipe ?? null} initialOccurrenceId={query.seance ?? null}
        initialView={query.vue ?? null}
        header={
          <>
      <ListHeader
        title="Équipes"
        tabs={sectionTabs(clubSlug, "equipes", "entrainements", club.roles)}
        description="Séances, présences et créneaux"
        actions={
          <ButtonLink href={`/c/${clubSlug}/planning`} variant="ghost" icon={<CalendarRange />}>
            Planning
          </ButtonLink>
        }
      />
          </>
        }
      />
    </PageContainer>
  );
}
