"use client";

import { LinkEndNotice } from "./LinkEndNotice";
import { actionKey } from "@/features/team-life/action-status";
import { openConflicts } from "@/features/team-life/match-conflicts";
import { HomeMatchConflicts } from "@/features/team-life/MatchConflicts";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, Dumbbell, ListChecks, UserRound, Users, Vote } from "lucide-react";
import { CountUp } from "@/components/motion/CountUp";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { CoachChecklist } from "@/features/coach-tasks/CoachChecklist";
import { formatShortDateTime } from "@/features/derogation-requests/labels";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { LicensedSearchCard } from "@/features/licensed-access/LicensedSearchCard";
import { usePublicIdentity, type PublicIdentity } from "@/features/public/PublicIdentityProvider";
import { TABLE_ROLE_LABELS } from "@/features/tables/role-labels";
import { PollResultCards } from "@/features/polls/PollResultCards";
import { ActionCenter, useActionCenter, type ActionCenterState } from "@/features/team-life/ActionCenter";
import { forPerson } from "@/features/team-life/action-status";
import { buildAgenda, type AgendaItem } from "@/features/team-life/agenda";
import { isAccountToken } from "@/lib/account/client";
import { ApiError } from "@/lib/api/client";
import { getPublicHome, type PublicHomeDto } from "@/lib/api/publicHome";
import { getTableLeaderboard, type TableLeaderboardDto } from "@/lib/api/publicTables";
import { displayName } from "@/lib/ui/display-name";
import { AgendaRow } from "./AgendaRow";
import { groupByDay } from "./group-by-day";
import { NextMatchCard } from "./NextMatchCard";
import { PersonTabs } from "./PersonTabs";
import { RecentMatches } from "./RecentMatches";
import { TeamRecords } from "./TeamRecords";
import { AdoptLinksNotice } from "@/features/accounts/AdoptLinksNotice";

interface HomeClub {
  name: string;
  logoUrl: string | null;
  timezone: string;
}

/**
 * Accueil personnel (retour du club, 2026-10-01 ; plan 21) : un onglet par
 * personne suivie, puis pour elle seule le prochain match, le bilan et les
 * derniers matchs de ses équipes, ce qu'il y a à faire, ses tables et son
 * agenda. Données réelles uniquement (ball-manager-back `/home`).
 */
export function PublicHomeApp({ clubSlug, club }: { clubSlug: string; club: HomeClub }) {
  const { identity, forget, switchTo } = usePublicIdentity();

  if (identity === undefined) return <ListSkeleton rows={5} />;
  if (identity === null) return <LicensedAccessGate module="home" />;
  return <PersonalHome clubSlug={clubSlug} club={club} identity={identity} onForget={forget} onSwitch={switchTo} />;
}

/** Accueil de la personne du jeton ; pendant un changement d'onglet, jamais les données de la précédente. */
function useHome(clubSlug: string, token: string) {
  const [state, setState] = useState<{ token: string; home: PublicHomeDto | null; error: Error | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getPublicHome(clubSlug, token)
      .then((home) => !cancelled && setState({ token, home, error: null }))
      .catch((err: unknown) => !cancelled && setState({ token, home: null, error: err instanceof Error ? err : new Error("Chargement impossible.") }));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token, attempt]);
  const current = state?.token === token ? state : null;
  const retry = () => {
    setState(null);
    setAttempt((n) => n + 1);
  };
  return { home: current?.home ?? null, error: current?.error ?? null, retry };
}

/** Tables tenues cette saison (classement public) : bloc secondaire, une panne n'empêche pas l'accueil. */
function useTablesDone(clubSlug: string, licencieId: string): number | null {
  const [board, setBoard] = useState<TableLeaderboardDto | null>(null);
  useEffect(() => {
    let cancelled = false;
    getTableLeaderboard(clubSlug)
      .then((result) => !cancelled && setBoard(result))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clubSlug]);
  return board ? (board.entries.find((e) => e.licencie.id === licencieId)?.done ?? 0) : null;
}

function PersonalHome({ clubSlug, club, identity, onForget, onSwitch }: { clubSlug: string; club: HomeClub; identity: PublicIdentity; onForget: () => void; onSwitch: (token: string) => void }) {
  const { home, error, retry } = useHome(clubSlug, identity.token);
  const [addingPerson, setAddingPerson] = useState(false);
  // Onglet demandé, retenu tant que l'identité n'a pas changé : il est marqué tout de suite.
  const [asked, setAsked] = useState<{ from: PublicIdentity; licencieId: string } | null>(null);
  const center = useActionCenter(clubSlug, identity.token);
  const tablesDone = useTablesDone(clubSlug, identity.licencie.id);
  const base = `/public/${clubSlug}`;

  if (error instanceof ApiError && error.isUnauthorized) {
    return <ErrorState title="Lien personnel expiré" description="Ton lien a été remplacé ou révoqué. Demande un nouveau lien." action={<Button onClick={onForget}>Demander un nouveau lien</Button>} />;
  }

  const person = home?.licencie ?? identity.licencie;
  const switching = asked?.from === identity;
  const activeId = switching ? asked.licencieId : identity.licencie.id;
  const severalPeople = (center.data?.people.length ?? 0) > 1;
  const canAdd = center.data?.canAddRelative ?? false;
  const coachTeams = home?.teams.filter((t) => t.relation === "COACH") ?? [];
  const playerTeams = home?.teams.filter((t) => t.relation === "PLAYER") ?? [];
  // Une entrée par équipe (coach d'abord) : coacher et jouer dans la même équipe ne donne qu'un bouton.
  const myTeams = [...coachTeams.map((t) => ({ id: t.id, name: t.name, coach: true })), ...playerTeams.map((t) => ({ id: t.id, name: t.name, coach: false }))].filter((t, i, all) => all.findIndex((o) => o.id === t.id) === i);
  const primaryTeam = myTeams[0] ?? null;
  const roleLine = [
    ...playerTeams.map((t) => `joue en ${t.name}`),
    ...coachTeams.map((t) => `coach ${t.name}`),
    home?.roles.coordinator ? "coordinateur" : null,
    home?.roles.admin ? "admin" : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-7">
      <LinkEndNotice clubSlug={clubSlug} endsOn={home?.personalLinkEndsOn} />
      <AdoptLinksNotice />
      <header className="enter flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="text-reflow flex flex-col gap-3">
          <p className="text-[15px] text-muted">
            <span className="font-medium text-foreground">
              {person.firstName} {person.lastName}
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
          {home?.roles.coach ? (
            <ButtonLink href={`${base}/sondages/nouveau`} variant="secondary" icon={<Vote />}>
              Créer un sondage
            </ButtonLink>
          ) : null}
        </div>
      </header>

      {center.data && severalPeople ? (
        <PersonTabs
          data={center.data}
          answers={center.answers}
          activeId={activeId}
          onAdd={canAdd ? () => setAddingPerson(true) : undefined}
          onSelect={(next) => {
            const token = center.tokens[next.tokenIndex];
            if (!token || token === identity.token) return;
            setAsked({ from: identity, licencieId: next.licencieId });
            onSwitch(token);
          }}
        />
      ) : null}

      {error ? (
        <ErrorState title="Accueil indisponible" description={error.message} action={<Button onClick={retry}>Réessayer</Button>} />
      ) : !home || switching ? (
        <ListSkeleton rows={5} />
      ) : (
        <PersonContent key={identity.token} clubSlug={clubSlug} club={club} identity={identity} home={home} center={center} myTeams={myTeams} tablesDone={tablesDone} onAddPerson={severalPeople ? undefined : () => setAddingPerson(true)} />
      )}

      <Sheet
        open={addingPerson}
        onClose={() => setAddingPerson(false)}
        title="Ajouter un enfant"
        description="Un parent avec plusieurs enfants au club : retrouve le nom de l'autre enfant et ajoute-le à ton compte. Chacun aura son onglet ici."
        side="bottom"
      >
        <LicensedSearchCard clubSlug={clubSlug} clubName={club.name} returnTo="accueil" variant="bare" />
      </Sheet>
    </div>
  );
}

interface MyTeam {
  id: string;
  name: string;
  coach: boolean;
}

/** Tout ce qui dépend de la personne affichée. */
function PersonContent({ clubSlug, club, identity, home, center, myTeams, tablesDone, onAddPerson }: { clubSlug: string; club: HomeClub; identity: PublicIdentity; home: PublicHomeDto; center: ActionCenterState; myTeams: MyTeam[]; tablesDone: number | null; onAddPerson?: () => void }) {
  const base = `/public/${clubSlug}`;
  const cardClub = { name: club.name, logoUrl: club.logoUrl };
  const mine = center.data ? forPerson(center.data, identity.licencie.id) : null;
  const conflicts = mine ? openConflicts(mine.matchConflicts, mine.actions, (a) => center.answers[actionKey(a)] ?? a.currentResponse) : [];
  const agenda = buildAgenda(home, mine);
  const coaches = home.teams.some((t) => t.relation === "COACH");
  const nextMatch = agenda.find((item) => item.kind === "MATCH" && item.entry.match.scoreHome === null && (item.entry.match.matchDatetime ?? "") >= new Date().toISOString());
  const shortcuts: { href: string; label: string; hint?: string; icon: React.ReactNode }[] = [
    ...myTeams.slice(1).map((t) => ({ href: `${base}/equipes/${t.id}`, label: `${t.coach ? "Fiche équipe" : "Mon équipe"} ${t.name}`, icon: <Users /> })),
    ...(home.roles.coach || home.roles.admin ? [{ href: `${base}/entrainements`, label: "Entraînements", hint: "Présences et séances", icon: <Dumbbell /> }] : []),
    ...(home.roles.coach || home.roles.admin ? [{ href: `${base}/sondages`, label: "Sondages", hint: "Questions à tes équipes et réponses", icon: <Vote /> }] : []),
    ...(home.roles.coach ? [{ href: `${base}/derogations/nouvelle`, label: "Demander une dérogation", icon: <CalendarPlus /> }] : []),
    ...(home.roles.coach || home.roles.coordinator || home.roles.admin ? [{ href: `${base}/derogations`, label: "Dérogations", hint: "Suivi des demandes", icon: <CalendarClock /> }] : []),
    ...(home.roles.admin ? [{ href: `${base}/taches-coachs`, label: "Tâches coachs", icon: <ListChecks /> }] : []),
    { href: `${base}/compte`, label: isAccountToken(identity.token) ? "Mon compte" : "Créer mon compte", icon: <UserRound /> },
  ];

  /** Un entraînement ne s'ouvre que pour son coach : la page Entraînements est réservée aux coachs. */
  const agendaHref = (item: AgendaItem): string | null => {
    if (item.kind === "MATCH") return `${base}/matchs/${item.entry.match.id}`;
    const e = item.event;
    if (e.kind === "MATCH") return `${base}/matchs/${e.id}`;
    return item.relations.includes("COACH") && e.team ? `${base}/entrainements?equipe=${e.team.id}&seance=${e.id}` : null;
  };

  return (
    <>
      {nextMatch?.kind === "MATCH" ? <NextMatchCard match={nextMatch.entry.match} href={`${base}/matchs/${nextMatch.entry.match.id}`} club={cardClub} /> : null}
      <TeamRecords clubSlug={clubSlug} teams={myTeams} base={base} />
      <RecentMatches results={home.recentResults} teamNames={myTeams.map((t) => t.name)} base={base} clubName={club.name} />

      {home.teams.length === 0 ? (
        <Notice tone="info">
          Aucune équipe n&apos;est encore associée à ton profil. Un responsable du club peut t&apos;ajouter à ton équipe {home.roles.coach ? "ou à celles que tu coaches " : ""}depuis la liste des joueurs.
        </Notice>
      ) : null}

      {/* Téléphone : à faire, tables et raccourcis, agenda. Ordinateur : tables et raccourcis à droite, dès le haut. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-10">
        <div className="flex min-w-0 flex-col gap-7">
          {/* Checklist hebdomadaire des coachs (demande du club, 2026-11-30). */}
          <CoachChecklist clubSlug={clubSlug} token={identity.token} isCoach={home.roles.coach} />
          <HomeMatchConflicts conflicts={conflicts} timezone={club.timezone} base={base} named={(center.data?.people.length ?? 0) > 1} />
          <ActionCenter clubSlug={clubSlug} timezone={club.timezone} {...center} data={mine} onAddPerson={onAddPerson} />
          <PollResultCards results={mine?.pollResults ?? []} clubSlug={clubSlug} timezone={club.timezone} />
          {/* Un coach a forcément un compte (demande du club, 2026-12-25) ; les autres peuvent encore venir par un lien personnel. */}
          {!home.roles.coach && !isAccountToken(identity.token) ? (
            <Notice tone="info" title="Crée ton compte">
              Les liens personnels vont être remplacés par des comptes (email et mot de passe), un par personne : chaque parent peut avoir le sien.{" "}
              <Link href={`${base}/compte`} className="font-medium underline underline-offset-4">
                Créer mon compte
              </Link>
            </Notice>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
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
        </aside>

        <section aria-labelledby="agenda-title" className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-2">
          <SectionHeader
            id="agenda-title"
            title="Mon agenda"
            description={coaches ? "Tes matchs à coacher et tes entraînements" : "Tes matchs et tes entraînements"}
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
              render={(item) => <AgendaRow item={item} href={agendaHref(item)} clubName={club.name} timezone={club.timezone} showRelations={home.teams.length > 1 || coaches} />}
              itemKey={(item) => item.key}
            />
          )}
        </section>
      </div>
    </>
  );
}

/** Un en-tête de date par jour, puis les rendez-vous de ce jour (jamais la même date répétée sur chaque ligne). */
function DayGroups<T>({ groups, render, itemKey }: { groups: ReturnType<typeof groupByDay<T>>; render: (item: T) => React.ReactNode; itemKey: (item: T) => string }) {
  return (
    <ol className="flex flex-col gap-5">
      {groups.map((g) => (
        <li key={g.key} className="flex flex-col gap-2">
          <h3 className="flex items-baseline gap-2">
            <span className="text-[15px] font-medium text-foreground">{g.label}</span>
            {g.items.length > 1 ? <span className="type-meta">{g.items.length} rendez-vous</span> : null}
          </h3>
          <ul className="surface-card divide-y divide-border overflow-hidden">
            {g.items.map((item) => (
              <li key={itemKey(item)}>{render(item)}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
