import { CalendarDays, Trophy } from "lucide-react";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { DEROGATION_REQUEST_ROLES, hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { currentSeasonStart } from "@/lib/season";
import { currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { getShellIdentity } from "@/components/shell/session";
import { PageContainer, SectionHeader } from "@/components/ui/PageHeader";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import { countServicesToCheck, listDerogationsToAnswer, listPlanningIssues, listSheetsToCheck, listSheetsToCollect } from "@/features/admin/suivi";
import { ListLink } from "@/features/dashboard/ListLink";
import { RequestsPreview } from "@/features/dashboard/RequestsPreview";
import { TodoList } from "@/features/dashboard/TodoList";
import { dashboardMatches, weekPreview } from "@/features/dashboard/week";
import { TimelineRow } from "@/features/matches/HomeMatchesAgenda";
import { NextMatchCard } from "@/features/public-home/NextMatchCard";
import { summarizeTables } from "@/features/tables/table-weeks";

const WEEK_SHOWN = 8;
const RESULTS_SHOWN = 6;

const today = (now: Date) => now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
const dayOf = (iso: string) => today(new Date(iso));

/**
 * Accueil du club (plan 38) : le prochain match, ce qui attend la personne, la semaine, les derniers résultats. Chaque
 * bloc ne lit que ce que le rôle peut ouvrir ; un bloc en panne le dit, les autres s'affichent.
 */
export default async function ClubDashboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubContext(clubSlug);
  const admin = isClubAdmin(club.roles);
  const canTables = hasAnyRole(club.roles, ["club_admin", "responsable_tables"]);
  const canReviewLinks = hasAnyRole(club.roles, ["club_admin", "correspondant_club"]);
  const canRequests = hasAnyRole(club.roles, DEROGATION_REQUEST_ROLES);
  const now = new Date();

  const accessToReview = async () => {
    const [queue, claims] = await Promise.all([api.accountLinks.queue(club.id), admin ? api.tables.claimRequests(club.id) : []]);
    return queue.filter((item) => item.status === "pending" && item.canDecide).length + claims.length;
  };
  const tablesToFill = async () => summarizeTables(await api.tables.list(club.id, weeksRangeFromSaturday(currentOrNextWeekendSaturday(club.timezone, now), 1, club.timezone))).toAssign;
  const readRequests = async () => {
    const [context, { requests }] = await Promise.all([api.derogationRequests.context(club.id), api.derogationRequests.list(club.id, { limit: 200 })]);
    return { manager: context.canManage, requests };
  };

  const [identity, matches, derogations, issues, toCollect, toCheck, services, access, tables, requests] = await Promise.all([
    getShellIdentity(),
    part(api.matches.list(club.id, { from: currentSeasonStart().toISOString() })),
    admin ? part(listDerogationsToAnswer(club.id)) : undefined,
    admin ? part(listPlanningIssues(club.id)) : undefined,
    admin ? part(listSheetsToCollect(club.id)) : undefined,
    admin ? part(listSheetsToCheck(club.id)) : undefined,
    admin ? part(countServicesToCheck(club.id)) : undefined,
    canReviewLinks ? part(accessToReview()) : undefined,
    canTables ? part(tablesToFill()) : undefined,
    canRequests ? part(readRequests()) : undefined,
  ]);

  const cardClub = { name: club.shortName ?? club.name, logoUrl: club.logoUrl, showDerogation: admin || identity.isPlatformAdmin };
  const base = `/c/${clubSlug}`;
  const season = matches ? dashboardMatches(matches, now) : null;
  const hasTodo = canTables || canReviewLinks;
  const days = new Map<string, NonNullable<typeof matches>>();
  for (const match of season ? weekPreview(season.week, now, WEEK_SHOWN) : []) days.set(dayOf(match.matchDatetime!), [...(days.get(dayOf(match.matchDatetime!)) ?? []), match]);

  const week = season ? (
    <section aria-labelledby="week" className="flex flex-col gap-3">
      <SectionHeader id="week" title={season.weekName === "ce week-end" ? "Ce week-end" : "Cette semaine"} className="px-1" action={<ListLink href={`${base}/matchs`} label="Tous les matchs" name="Tous les matchs" />} />
      {season.week.length === 0 ? (
        <EmptyState icon={<CalendarDays />} title={`Aucun match ${season.weekName}`} description="Les prochains sont dans Matchs." compact />
      ) : (
        [...days].map(([day, list]) => (
          <div key={day} className="flex flex-col gap-2">
            <p className="px-1 text-[15px] font-semibold text-muted first-letter:uppercase">{day}</p>
            <ul className="surface-card divide-y divide-border overflow-hidden">
              {list.map((match) => (
                <li key={match.id}>
                  <TimelineRow match={match} href={`${base}/matchs/${match.id}`} club={cardClub} showVenue details />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {season.week.length > WEEK_SHOWN ? <p className="px-1 text-sm text-muted">{`${season.week.length - WEEK_SHOWN} de plus dans Matchs`}</p> : null}
    </section>
  ) : null;

  const results = season ? (
    <section aria-labelledby="results" className="flex flex-col gap-3">
      <SectionHeader
        id="results"
        title="Derniers résultats"
        description={season.results.length ? `${season.wins} victoire${season.wins > 1 ? "s" : ""} sur ${season.results.length} match${season.results.length > 1 ? "s" : ""}` : undefined}
        className="px-1"
        action={<ListLink href={`${base}/resultats`} label="Tous" name="Tous les résultats" />}
      />
      {season.results.length === 0 ? (
        <EmptyState icon={<Trophy />} title="Aucun résultat pour l'instant" description="Les scores apparaissent ici dès que la FFBB les publie." compact />
      ) : (
        <ul className="surface-card divide-y divide-border overflow-hidden">
          {season.results.slice(0, RESULTS_SHOWN).map((match) => (
            <li key={match.id}>
              <TimelineRow match={match} href={`${base}/matchs/${match.id}`} club={cardClub} lead="date" />
            </li>
          ))}
        </ul>
      )}
    </section>
  ) : null;

  const requestsBlock = requests ? (
    <RequestsPreview requests={requests.requests} manager={requests.manager} timezone={club.timezone} base={base} now={now} />
  ) : requests === null ? (
    <Unreadable text="Demandes de dérogation indisponibles" />
  ) : null;

  return (
    <PageContainer width="wide" className="gap-10">
      <header className="enter flex flex-col gap-1.5">
        <h1 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.042em] text-foreground first-letter:uppercase lg:text-[3.25rem]">{today(now)}</h1>
        <p className="text-reflow text-[15px] leading-snug text-muted sm:text-[17px]">{season?.sentence ?? club.name}</p>
      </header>

      {season?.next || hasTodo ? (
        <div className={season?.next && hasTodo ? "grid gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : "grid"}>
          {season?.next ? <NextMatchCard named match={season.next} href={`${base}/matchs/${season.next.id}`} club={cardClub} timezone={club.timezone} /> : null}
          {hasTodo ? <TodoList base={base} parts={{ derogations, issues, access, toCollect, toCheck, tables, services }} /> : null}
        </div>
      ) : null}

      {season ? (
        <div className="grid items-start gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {week}
          <div className="flex flex-col gap-10">
            {requestsBlock}
            {results}
          </div>
        </div>
      ) : (
        <>
          <Unreadable text="Matchs indisponibles" />
          {requestsBlock}
        </>
      )}
    </PageContainer>
  );
}

function Unreadable({ text }: { text: string }) {
  return (
    <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-5">
      <p className="text-base text-muted">{text}</p>
      <RetryButton />
    </div>
  );
}
