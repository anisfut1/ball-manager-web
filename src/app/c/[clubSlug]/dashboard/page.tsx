import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Trophy,
  Users,
} from "lucide-react";
import { requireClubContext } from "@/lib/tenancy/club-context";
import {
  DEROGATION_REQUEST_ROLES,
  hasAnyRole,
  isClubAdmin,
} from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { currentSeasonStart } from "@/lib/season";
import { getShellIdentity } from "@/components/shell/session";
import { PageContainer, SectionHeader } from "@/components/ui/PageHeader";
import { StatCard, StatStrip } from "@/components/ui/StatCard";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { MatchTicket } from "@/features/matches/MatchTicket";
import { TimelineRow } from "@/features/matches/HomeMatchesAgenda";
import {
  defaultWeekend,
  matchWeekendKey,
} from "@/features/matches/match-filters";
import { QuickLink } from "@/features/dashboard/QuickLink";
import { DashboardRequestsCard } from "@/features/derogation-requests/DashboardRequestsCard";

function greetingDate(): string {
  return new Date().toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/**
 * Tableau de bord : uniquement des données réelles déjà exposées par
 * ball-manager-back (matchs de la saison, anomalies, dérogations). Les
 * indicateurs admin ne sont chargés — et affichés — que pour un club_admin ;
 * les raccourcis ne mènent qu'aux pages que le rôle peut réellement ouvrir.
 */
export default async function ClubDashboardPage({
  params,
}: {
  params: Promise<{ clubSlug: string }>;
}) {
  const { clubSlug } = await params;
  const club = await requireClubContext(clubSlug);
  const admin = isClubAdmin(club.roles);
  const canTables = hasAnyRole(club.roles, [
    "club_admin",
    "responsable_tables",
  ]);
  const canRequests = hasAnyRole(club.roles, DEROGATION_REQUEST_ROLES);

  const [identity, matches, issues, derogations, requests] = await Promise.all([
    getShellIdentity(),
    api.matches.list(club.id, { from: currentSeasonStart().toISOString() }),
    admin ? api.issues.list(club.id) : Promise.resolve(null),
    admin ? api.derogations.list(club.id) : Promise.resolve(null),
    // Bloc secondaire : une panne du module ne casse jamais l'accueil.
    canRequests
      ? Promise.all([
          api.derogationRequests.context(club.id),
          api.derogationRequests.list(club.id, { limit: 200 }),
        ]).catch(() => null)
      : Promise.resolve(null),
  ]);

  const now = new Date();
  const thisWeekend = defaultWeekend(now);
  const dated = matches.filter((m) => m.matchDatetime !== null);
  const weekend = dated.filter(
    (m) => matchWeekendKey(m.matchDatetime!) === thisWeekend,
  );
  const upcoming = dated
    .filter((m) => new Date(m.matchDatetime!) >= now)
    .sort(
      (a, b) =>
        new Date(a.matchDatetime!).getTime() -
        new Date(b.matchDatetime!).getTime(),
    );
  const results = dated
    .filter(
      (m) =>
        new Date(m.matchDatetime!) < now &&
        m.scoreHome !== null &&
        m.scoreAway !== null,
    )
    .sort(
      (a, b) =>
        new Date(b.matchDatetime!).getTime() -
        new Date(a.matchDatetime!).getTime(),
    );
  const openIssues = issues?.filter((i) => i.status === "open") ?? null;
  const derogationsToAnswer =
    derogations?.filter((d) => d.actionRequired) ?? null;

  const cardClub = {
    name: club.shortName ?? club.name,
    logoUrl: club.logoUrl,
    showDerogation: admin || identity.isPlatformAdmin,
  };
  const base = `/c/${clubSlug}`;

  return (
    <PageContainer width="wide" className="gap-10">
      <header className="enter flex flex-col gap-2">
        <p className="text-[15px] text-muted">{club.name}, saison en cours</p>
        <h1 className="type-display text-foreground first-letter:uppercase">{greetingDate()}</h1>
      </header>

      <div className={upcoming[0] ? "grid grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : "contents"}>
      {upcoming[0] ? (
        <MatchTicket match={upcoming[0]} href={`${base}/matchs/${upcoming[0].id}`} club={cardClub} className="enter" now={now} />
      ) : null}

      <StatStrip label="Indicateurs" className={upcoming[0] ? "xl:grid-cols-2 xl:[&>*:nth-child(2n+1)]:border-l-0 xl:[&>*:nth-child(n+3)]:border-t" : undefined}>
        <StatCard
          bare
          label="Cette journée"
          value={weekend.length}
          icon={<CalendarDays />}
          hint={`dont ${weekend.filter((m) => m.isHome === true).length} à domicile`}
          href={`${base}/matchs`}
        />
        <StatCard
          bare
          label="À venir"
          value={upcoming.length}
          icon={<CalendarRange />}
          hint="d'ici la fin de saison"
          href={`${base}/matchs?when=upcoming`}
          tone="neutral"
        />
        {openIssues ? (
          <StatCard
            bare
            label="Anomalies"
            value={openIssues.length}
            icon={<AlertTriangle />}
            hint={openIssues.length ? "à examiner" : "rien à signaler"}
            href={`${base}/admin/issues`}
            tone={openIssues.length ? "warning" : "success"}
          />
        ) : (
          <StatCard
            bare
            label="Résultats"
            value={results.length}
            icon={<Trophy />}
            hint="matchs joués"
            href={`${base}/matchs?when=past`}
            tone="neutral"
          />
        )}
        {derogationsToAnswer ? (
          <StatCard
            bare
            label="Dérogations FBI"
            value={derogationsToAnswer.length}
            icon={<CalendarClock />}
            hint={
              derogationsToAnswer.length
                ? "attendent votre réponse"
                : "aucune réponse attendue"
            }
            href={`${base}/admin/derogations`}
            tone={derogationsToAnswer.length ? "warning" : "neutral"}
          />
        ) : (
          <StatCard
            bare
            label="Victoires"
            value={
              results.filter((m) =>
                m.isHome
                  ? m.scoreHome! > m.scoreAway!
                  : m.scoreAway! > m.scoreHome!,
              ).length
            }
            icon={<Trophy />}
            hint={`sur ${results.length} match${results.length > 1 ? "s" : ""} joué${results.length > 1 ? "s" : ""}`}
            tone="success"
          />
        )}
      </StatStrip>
      </div>

      {/* Mobile/tablette : les demandes en attente passent avant les résultats (dans la colonne latérale sur desktop). */}
      {requests ? (
        <div className="-mt-4 xl:hidden">
          <DashboardRequestsCard
            requests={requests[1].requests}
            manager={requests[0].canManage}
            href={`${base}/derogations`}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex flex-col gap-4">
          {/* Retour du club, 2026-10-01 : « sur la page accueil enlève prochains matchs, mets juste derniers résultats ». */}
          <SectionHeader
            title="Derniers résultats"
            action={
              <ButtonLink
                href={`${base}/resultats`}
                variant="ghost"
                size="sm"
                iconRight={<ArrowRight />}
              >
                Tout voir
              </ButtonLink>
            }
          />
          {results.length === 0 ? (
            <EmptyState
              icon={<Trophy />}
              title="Aucun résultat pour l'instant"
              description="Les scores apparaissent ici dès qu'ils sont publiés par la FFBB"
              compact
            />
          ) : (
            <ul className="surface-card stagger divide-y divide-border overflow-hidden">
              {results.slice(0, 8).map((match) => (
                <li key={match.id}>
                  <TimelineRow
                    match={match}
                    href={`${base}/matchs/${match.id}`}
                    club={cardClub}
                    lead="date"
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          {requests ? (
            <div className="hidden xl:block">
              <DashboardRequestsCard
                requests={requests[1].requests}
                manager={requests[0].canManage}
                href={`${base}/derogations`}
              />
            </div>
          ) : null}
          <SectionHeader title="Accès rapides" />
          <nav aria-label="Accès rapides" className="surface-card flex flex-col divide-y divide-border overflow-hidden">
            <QuickLink
              href={`${base}/matchs`}
              icon={<CalendarDays />}
              title="Matchs"
              description="Calendrier et scores FFBB"
            />
            <QuickLink
              href={`${base}/joueurs`}
              icon={<Users />}
              title="Joueurs"
              description="Fiches, matchs joués, statistiques"
            />
            {canTables ? (
              <QuickLink
                href={`${base}/tables`}
                icon={<ClipboardList />}
                title="Tables de marque"
                description="Postes à pourvoir pour les matchs à domicile"
              />
            ) : null}
            {admin ? (
              <QuickLink
                href={`${base}/admin/derogations`}
                icon={<CalendarClock />}
                title="Dérogations FBI"
                description="Statut officiel sur FBI"
              />
            ) : null}
          </nav>
        </aside>
      </div>
    </PageContainer>
  );
}
