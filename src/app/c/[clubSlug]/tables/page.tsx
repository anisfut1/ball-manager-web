import { KeyRound, Trophy } from "lucide-react";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { WEEKS_SHOWN, weekFromParam, windowStart } from "@/features/tables/table-weeks";
import { PageContainer } from "@/components/ui/PageHeader";
import { ListHeader } from "@/components/ui/ListHeader";
import { ButtonLink } from "@/components/ui/Button";
import { TablesBoard } from "@/features/tables/TablesBoard";

/**
 * Tables de marque : une semaine à la fois (lundi → dimanche, plan 38), les suivantes dans le sélecteur. Un match
 * extérieur ne sert qu'à calculer l'indisponibilité, jamais affiché ici. Accessible à club_admin et responsable_tables,
 * même porte que ball-manager-back. Anciens liens `?weekend=` : toute date ouvre sa semaine.
 */
export default async function TablesPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, ["club_admin", "responsable_tables"]);
  const currentSaturday = currentOrNextWeekendSaturday(club.timezone);
  const start = windowStart(weekFromParam((await searchParams).weekend, club.timezone), currentSaturday);
  const matches = await api.tables.list(club.id, { ...weeksRangeFromSaturday(start, WEEKS_SHOWN, club.timezone), calledOff: true });

  return (
    <PageContainer width="wide">
      <ListHeader
        title="Tables de marque"
        description="Qui tient la table, et ce qui manque"
        actions={
          <>
            <ButtonLink href={`/c/${clubSlug}/tables/classement`} icon={<Trophy />}>
              Classement
            </ButtonLink>
            {isClubAdmin(club.roles) ? (
              <ButtonLink href={`/c/${clubSlug}/joueurs/acces`} icon={<KeyRound />}>
                Accès
              </ButtonLink>
            ) : null}
          </>
        }
      />
      <TablesBoard clubId={club.id} matches={matches} timezone={club.timezone} currentSaturday={currentSaturday} />
    </PageContainer>
  );
}
