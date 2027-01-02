import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { isClubAdmin } from "@/lib/permissions/roles";
import { part } from "@/lib/api/part";
import { api } from "@/lib/api/server";
import { currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { PageContainer } from "@/components/ui/PageHeader";
import { ListHeader } from "@/components/ui/ListHeader";
import { loadClubLeaderboard } from "@/features/tables/club-leaderboard";
import { PodiumCard } from "@/features/tables/PodiumCard";
import { TablesBoard } from "@/features/tables/TablesBoard";
import { AccessLink, TablesLayout } from "@/features/tables/TablesLayout";
import { WEEKS_SHOWN, weekFromParam, windowStart } from "@/features/tables/table-weeks";

/**
 * Tables de marque : le podium de la saison, puis une semaine à la fois (lundi → dimanche, plans 38 et 42), les suivantes
 * dans le sélecteur. Un match extérieur ne sert qu'à calculer l'indisponibilité, jamais affiché ici. Accessible à
 * club_admin et responsable_tables, même porte que ball-manager-back. Anciens liens `?weekend=` : toute date ouvre sa
 * semaine. Le podium est un bloc secondaire : en panne, la page s'affiche.
 */
export default async function TablesPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, ["club_admin", "responsable_tables"]);
  const currentSaturday = currentOrNextWeekendSaturday(club.timezone);
  const start = windowStart(weekFromParam((await searchParams).weekend, club.timezone), currentSaturday);
  const [matches, board] = await Promise.all([api.tables.list(club.id, { ...weeksRangeFromSaturday(start, WEEKS_SHOWN, club.timezone), calledOff: true }), part(loadClubLeaderboard(clubSlug))]);

  return (
    <PageContainer width="wide" className="gap-6">
      <ListHeader title="Tables de marque" description="Qui tient la table, et ce qui manque" />
      <TablesLayout side={<PodiumCard board={board} href={`/c/${clubSlug}/tables/classement`} totals />} foot={isClubAdmin(club.roles) ? <AccessLink href={`/c/${clubSlug}/joueurs/acces`} /> : null}>
        <TablesBoard clubId={club.id} matches={matches} timezone={club.timezone} currentSaturday={currentSaturday} />
      </TablesLayout>
    </PageContainer>
  );
}
