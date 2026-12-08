"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, ListChecks, CalendarDays, CalendarPlus, CalendarRange, Dumbbell, Megaphone, Shirt, Trophy, UserRound, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { formatShortDateTime } from "@/features/derogation-requests/labels";
import { MatchCard, OutcomeBox } from "@/features/matches/MatchCard";
import { MatchTicket } from "@/features/matches/MatchTicket";
import { matchOutcome } from "@/features/matches/match-display";
import { CountUp } from "@/components/motion/CountUp";
import { displayName } from "@/lib/ui/display-name";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { LicensedSearchCard } from "@/features/licensed-access/LicensedSearchCard";
import { usePublicIdentity, type PublicIdentity } from "@/features/public/PublicIdentityProvider";
import { TABLE_ROLE_LABELS } from "@/features/tables/role-labels";
import { ActionCenter, useActionCenter } from "@/features/team-life/ActionCenter";
import { buildAgenda, type AgendaItem } from "@/features/team-life/agenda";
import { PlanningEventCard } from "@/features/team-life/PlanningView";
import { ApiError } from "@/lib/api/client";
import { getPublicHome, type HomeRelation, type PublicHomeDto } from "@/lib/api/publicHome";
import { getTableLeaderboard } from "@/lib/api/publicTables";
import { isAccountToken } from "@/lib/account/client";
import { groupByDay } from "./group-by-day";
import { CoachChecklist } from "@/features/coach-tasks/CoachChecklist";

interface HomeClub {
  name: string;
  logoUrl: string | null;
  timezone: string;
}

const RELATION_LABEL: Record<HomeRelation, string> = { COACH: "Tu coaches", PLAYER: "Ton équipe" };

/**
 * Accueil personnel (retour du club, 2026-10-01 : « un onglet accueil pour
 * les coachs, il verra son agenda avec les matchs de ses équipes et où il
 * doit coacher. Pareil pour le joueur : en fonction de sa licence, on sait
 * son équipe »). Données réelles uniquement (ball-manager-back `/home`).
 */
export function PublicHomeApp({ clubSlug, club }: { clubSlug: string; club: HomeClub }) {
  const { identity, forget } = usePublicIdentity();

  if (identity === undefined) return <ListSkeleton rows={5} />;
  if (identity === null) return <LicensedAccessGate module="home" />;
  return <PersonalHome key={identity.token} clubSlug={clubSlug} club={club} identity={identity} onForget={forget} />;
}

function PersonalHome({ clubSlug, club, identity, onForget }: { clubSlug: string; club: HomeClub; identity: PublicIdentity; onForget: () => void }) {
  const [home, setHome] = useState<PublicHomeDto | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [addingPerson, setAddingPerson] = useState(false);
  const center = useActionCenter(clubSlug, identity.token);
  // Tables tenues cette saison (classement public) — bloc secondaire : une panne n'empêche pas l'accueil.
  const [tablesDone, setTablesDone] = useState<number | null>(null);
  const base = `/public/${clubSlug}`;

  useEffect(() => {
    let cancelled = false;
    getTableLeaderboard(clubSlug)
      .then((board) => !cancelled && setTablesDone(board.entries.find((e) => e.licencie.id === identity.licencie.id)?.done ?? 0))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clubSlug, identity.licencie.id]);

  useEffect(() => {
    let cancelled = false;
    getPublicHome(clubSlug, identity.token)
      .then((result) => !cancelled && setHome(result))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err : new Error("Chargement impossible.")));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, identity.token]);

  if (error instanceof ApiError && error.isUnauthorized) {
    return <ErrorState title="Lien personnel expiré" description="Ton lien a été remplacé ou révoqué. Demande un nouveau lien." action={<Button onClick={onForget}>Demander un nouveau lien</Button>} />;
  }
  if (error) return <ErrorState title="Accueil indisponible" description={error.message} />;
  if (!home) return <ListSkeleton rows={5} />;

  const cardClub = { name: club.name, logoUrl: club.logoUrl };
  // Matchs de l'accueil + entraînements (et matchs des autres enfants de l'appareil), retour du club 2026-10-09.
  const agenda = buildAgenda(home, center.data);
  const severalPeople = (center.data?.people.length ?? 0) > 1;
  const coachTeams = home.teams.filter((t) => t.relation === "COACH");
  const playerTeams = home.teams.filter((t) => t.relation === "PLAYER");
  // Une entrée par équipe (coach d'abord) : coacher et jouer dans la même équipe ne donne qu'un bouton.
  const myTeams = [...coachTeams.map((t) => ({ id: t.id, name: t.name, coach: true })), ...playerTeams.map((t) => ({ id: t.id, name: t.name, coach: false }))].filter((t, i, all) => all.findIndex((o) => o.id === t.id) === i);

  const nextMatch = agenda.find((item) => item.kind === "MATCH" && item.entry.match.scoreHome === null && (item.entry.match.matchDatetime ?? "") >= new Date().toISOString());
  const primaryTeam = myTeams[0] ?? null;
  const shortcuts: { href: string; label: string; hint?: string; icon: React.ReactNode }[] = [
    ...myTeams.slice(1).map((t) => ({ href: `${base}/equipes/${t.id}`, label: `${t.coach ? "Fiche équipe" : "Mon équipe"} ${t.name}`, icon: <Users /> })),
    ...(home.roles.coach || home.roles.admin ? [{ href: `${base}/entrainements`, label: "Entraînements", hint: "Présences et séances", icon: <Dumbbell /> }] : []),
    ...(home.roles.coach ? [{ href: `${base}/derogations/nouvelle`, label: "Demander une dérogation", icon: <CalendarPlus /> }] : []),
    ...(home.roles.coach || home.roles.coordinator || home.roles.admin ? [{ href: `${base}/derogations`, label: "Dérogations", hint: "Suivi des demandes", icon: <CalendarClock /> }] : []),
    ...(home.roles.admin ? [{ href: `${base}/taches-coachs`, label: "Tâches coachs", icon: <ListChecks /> }] : []),
    { href: `${base}/compte`, label: isAccountToken(identity.token) ? "Mon compte" : "Créer mon compte", icon: <UserRound /> },
  ];
  const roleLine = [
    ...playerTeams.map((t) => `joue en ${t.name}`),
    ...coachTeams.map((t) => `coach ${t.name}`),
    home.roles.coordinator ? "coordinateur" : null,
    home.roles.admin ? "admin" : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-10">
      <header className="enter flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="text-reflow flex flex-col gap-3">
          <p className="text-[15px] text-muted">
            <span className="font-medium text-foreground">
              {home.licencie.firstName} {home.licencie.lastName}
            </span>
            {roleLine.length ? <span>, {roleLine.join(", ")}</span> : null}
          </p>
          <h1 className="type-display">Ta semaine au club</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {primaryTeam ? (
            <ButtonLink href={`${base}/equipes/${primaryTeam.id}`} variant="primary" icon={<Users />} iconRight={<ArrowRight />}>
              {primaryTeam.coach ? "Fiche équipe" : "Mon équipe"} {primaryTeam.name}
            </ButtonLink>
          ) : null}
          <ButtonLink href={`${base}/planning`} variant="secondary" icon={<CalendarRange />}>
            Mon planning
          </ButtonLink>
        </div>
      </header>

      {!isAccountToken(identity.token) ? (
        <Notice tone="info" title="Crée ton compte">
          Les liens personnels vont être remplacés par des comptes (email et mot de passe), un par personne : chaque parent peut avoir le sien.{" "}
          <Link href={`${base}/compte`} className="font-medium underline underline-offset-4">
            Créer mon compte
          </Link>
        </Notice>
      ) : null}

      {/* Checklist hebdomadaire des coachs (demande du club, 2026-11-30). */}
      <CoachChecklist clubSlug={clubSlug} token={identity.token} />

      <ActionCenter clubSlug={clubSlug} timezone={club.timezone} {...center} onAddPerson={() => setAddingPerson(true)} />
      <Sheet
        open={addingPerson}
        onClose={() => setAddingPerson(false)}
        title="Ajouter un enfant"
        description="Un parent avec plusieurs enfants au club : retrouve le nom de l'autre enfant et ajoute-le à ton compte. Les entraînements de chacun s'afficheront ensemble ici."
        side="bottom"
      >
        <LicensedSearchCard clubSlug={clubSlug} clubName={club.name} returnTo="accueil" variant="bare" />
      </Sheet>

      {home.teams.length === 0 ? (
        <Notice tone="info">
          Aucune équipe n&apos;est encore associée à ton profil. Un responsable du club peut t&apos;ajouter à ton équipe {home.roles.coach ? "ou à celles que tu coaches " : ""}depuis la liste des joueurs.
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="agenda-title" className="flex flex-col gap-4">
          {nextMatch && nextMatch.kind === "MATCH" ? (
            <MatchTicket match={nextMatch.entry.match} href={`${base}/matchs/${nextMatch.entry.match.id}`} club={cardClub} className="enter mb-6" />
          ) : null}
          <SectionHeader
            id="agenda-title"
            title="Mon agenda"
            description={coachTeams.length ? "Tes matchs à coacher et tes entraînements" : "Tes matchs et tes entraînements"}
            action={
              /* Retour du club, 2026-10-10 : le planning doit rester bien visible, il est beaucoup cliqué. */
              <ButtonLink href={`${base}/planning`} variant="ghost" size="sm" iconRight={<ArrowRight />}>
                Planning complet
              </ButtonLink>
            }
          />
          {agenda.length === 0 ? (
            <EmptyState compact icon={<CalendarDays />} title="Rien de prévu" description={home.teams.length ? "Les prochains matchs (publiés par la FFBB) et les entraînements de tes équipes apparaîtront ici." : "Ton agenda s'affichera dès qu'une équipe sera associée à ton profil."} />
          ) : (
            <DayGroups
              groups={groupByDay(nextMatch ? agenda.filter((item) => item !== nextMatch) : agenda, (item) => item.at, club.timezone)}
              render={(item: AgendaItem) => {
                const relations = item.kind === "MATCH" ? item.entry.relations : item.relations;
                const forNames = item.kind === "EVENT" && severalPeople ? item.forFirstNames : [];
                const badges =
                  home.teams.length > 1 || severalPeople || relations.includes("COACH") ? (
                    <p className="flex flex-wrap gap-1.5">
                      {relations.map((r) => (
                        <StatusBadge key={r} size="sm" tone={r === "COACH" ? "info" : "accent"} icon={r === "COACH" ? <Megaphone /> : <Shirt />}>
                          {RELATION_LABEL[r]}
                        </StatusBadge>
                      ))}
                      {forNames.length ? (
                        <StatusBadge size="sm" tone="neutral" icon={<UserRound />}>
                          {forNames.join(", ")}
                        </StatusBadge>
                      ) : null}
                    </p>
                  ) : null;
                if (item.kind === "MATCH") {
                  const { match } = item.entry;
                  return (
                    <div className="flex flex-col gap-1.5">
                      {badges}
                      <MatchCard match={match} href={`${base}/matchs/${match.id}`} club={cardClub} hideDate />
                    </div>
                  );
                }
                const e = item.event;
                const href = e.kind === "MATCH" ? `${base}/matchs/${e.id}` : relations.includes("COACH") && e.team ? `${base}/entrainements?equipe=${e.team.id}&seance=${e.id}` : null;
                const card = <PlanningEventCard event={e} timezone={club.timezone} interactive={Boolean(href)} />;
                return (
                  <div className="flex flex-col gap-1.5">
                    {badges}
                    {href ? (
                      <Link href={href} className="block rounded-[var(--radius-xl)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
                        {card}
                      </Link>
                    ) : (
                      card
                    )}
                  </div>
                );
              }}
              itemKey={(item) => item.key}
              unit="rendez-vous"
            />
          )}
        </section>

        {/* Retour du club, 2026-10-10 : tables et derniers résultats remontés (avant l'agenda sur mobile, à droite sur grand écran). */}
        <aside className="order-first flex flex-col gap-8 xl:order-none">
          <section aria-labelledby="duties-title" className="flex flex-col gap-3">
            <SectionHeader id="duties-title" title="Mes tables de marque" as="h2" />
            <Link href={`${base}/tables`} data-press className="surface-card row-link group flex items-end justify-between gap-4 p-5" data-interactive="true">
              <span className="flex flex-col gap-1">
                <span className="type-numeric text-5xl leading-none text-foreground">{tablesDone === null ? "–" : <CountUp value={tablesDone} />}</span>
                <span className="text-sm text-muted">table{(tablesDone ?? 0) > 1 ? "s" : ""} tenue{(tablesDone ?? 0) > 1 ? "s" : ""} cette saison</span>
              </span>
              <span className="flex items-center gap-1 text-sm text-foreground">
                {home.tableDuties.length ? `${home.tableDuties.length} prévue${home.tableDuties.length > 1 ? "s" : ""}` : "Se positionner"}
                <ArrowRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 text-subtle" />
              </span>
            </Link>
            {home.tableDuties.length ? (
              <ul className="surface-card divide-y divide-border overflow-hidden">
                {home.tableDuties.map((d) => (
                  <li key={`${d.matchId}-${d.role}`} className="flex items-center gap-3 px-4 py-3">
                    <span className="sheet-box" data-filled="true" aria-hidden>
                      ✓
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{TABLE_ROLE_LABELS[d.role]}</p>
                      <p className="type-meta truncate">
                        <span className="type-numeric">{formatShortDateTime(d.matchDatetime, club.timezone)}</span>
                        {d.teamName ? ` · ${d.teamName}` : ""}
                        {d.opponentName ? ` contre ${displayName(d.opponentName)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section aria-labelledby="shortcuts-title" className="flex flex-col gap-3">
            <SectionHeader id="shortcuts-title" title="Raccourcis" as="h2" />
            <ul className="surface-card divide-y divide-border overflow-hidden">
              {shortcuts.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} data-press className="row-link flex items-center gap-3 px-4 py-3 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover">
                    <span aria-hidden className="inline-flex text-subtle [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-foreground">{item.label}</span>
                      {item.hint ? <span className="block text-[13px] text-muted">{item.hint}</span> : null}
                    </span>
                    <ArrowRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="results-title" className="flex flex-col gap-3">
            <SectionHeader id="results-title" title="Derniers résultats" />
            {home.recentResults.length === 0 ? (
              <EmptyState compact icon={<Trophy />} title="Pas encore de résultat" description="Les scores de tes équipes apparaissent ici dès leur publication" />
            ) : (
              <ul className="surface-card stagger divide-y divide-border overflow-hidden">
                {home.recentResults.map(({ match }) => {
                  const outcome = matchOutcome(match);
                  const ours = match.isHome === false ? match.scoreAway : match.scoreHome;
                  const theirs = match.isHome === false ? match.scoreHome : match.scoreAway;
                  return (
                    <li key={match.id}>
                      <Link href={`${base}/matchs/${match.id}`} data-press className="row-link flex items-center gap-3 px-4 py-3 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover">
                        <OutcomeBox outcome={outcome ?? "draw"} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-foreground">{match.teamName ?? club.name}</span>
                          <span className="block truncate text-[13px] text-muted">
                            {match.isHome === false ? "à " : "contre "}
                            {displayName(match.opponentName)}
                          </span>
                        </span>
                        <span className="type-numeric text-lg text-foreground">
                          {ours}–{theirs}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Un en-tête de date par jour, puis les matchs de ce jour (jamais la même date répétée sur chaque carte). */
function DayGroups<T>({ groups, render, itemKey, compact, unit = "matchs" }: { groups: ReturnType<typeof groupByDay<T>>; render: (item: T) => React.ReactNode; itemKey: (item: T) => string; compact?: boolean; unit?: string }) {
  return (
    <ol className={compact ? "flex flex-col gap-5" : "flex flex-col gap-7"}>
      {groups.map((g) => (
        <li key={g.key} className="flex flex-col gap-2.5">
          <h3 className="flex items-baseline gap-2 border-b border-border pb-1.5">
            <span className={compact ? "text-sm font-medium text-foreground" : "text-base font-medium text-foreground"}>{g.label}</span>
            {g.items.length > 1 ? <span className="type-meta">{g.items.length} {unit}</span> : null}
          </h3>
          <ul className="stagger flex flex-col gap-3">
            {g.items.map((item) => (
              <li key={itemKey(item)}>{render(item)}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
