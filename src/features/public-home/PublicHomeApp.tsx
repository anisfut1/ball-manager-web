"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarDays, CalendarPlus, ChevronRight, Dumbbell, ListChecks, UserPlus, UserRound, Users, Vote } from "lucide-react";
import { ClubSpaceEntry } from "@/components/public/ClubSpaceEntry";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { AdoptLinksNotice } from "@/features/accounts/AdoptLinksNotice";
import { CoachChecklist } from "@/features/coach-tasks/CoachChecklist";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { LicensedSearchCard } from "@/features/licensed-access/LicensedSearchCard";
import { PollActionCard, isPollDone } from "@/features/polls/PollActionCard";
import { PollResultCards } from "@/features/polls/PollResultCards";
import { usePublicIdentity, type PublicIdentity } from "@/features/public/PublicIdentityProvider";
import { useActionCenter, type ActionCenterState } from "@/features/team-life/ActionCenter";
import { actionKey, forPerson } from "@/features/team-life/action-status";
import { openConflicts } from "@/features/team-life/match-conflicts";
import { HomeMatchConflicts } from "@/features/team-life/MatchConflicts";
import { useReplies } from "@/features/team-life/use-replies";
import { isAccountToken } from "@/lib/account/client";
import { ApiError } from "@/lib/api/client";
import { getPublicHome, type PublicHomeDto } from "@/lib/api/publicHome";
import { buildEntries, nextMatchEntry, type PollAction } from "./home-entries";
import { HomePlanning, waitingAnswers } from "./HomePlanning";
import { LinkEndNotice } from "./LinkEndNotice";
import { NextMatchCard } from "./NextMatchCard";
import { NextMatchPanel } from "./NextMatchPanel";
import { PersonTabs } from "./PersonTabs";
import { RecentMatches } from "./RecentMatches";
import { SeasonCard } from "./SeasonCard";

interface HomeClub {
  name: string;
  logoUrl: string | null;
  timezone: string;
}

/**
 * Accueil personnel (plans 21 et 42) : un onglet par personne suivie, puis
 * pour elle seule le prochain match et sa réponse, la saison, et « Mon
 * planning », où l'agenda et les réponses ne font qu'une liste. Données réelles uniquement (ball-manager-back `/home`).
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
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getPublicHome(clubSlug, token)
      .then((home) => !cancelled && setState({ token, home, error: null }))
      .catch((err: unknown) => !cancelled && setState((s) => ({ token, home: s?.token === token ? s.home : null, error: err instanceof Error ? err : new Error("À réessayer dans un instant.") })))
      .finally(() => !cancelled && setRetrying(false));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token, attempt]);
  const current = state?.token === token ? state : null;
  /** L'erreur et ce qui est déjà lu restent affichés jusqu'à la réponse : jamais de retour au gris. */
  const retry = () => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  };
  return { home: current?.home ?? null, error: current?.error ?? null, retry, retrying };
}

function PersonalHome({ clubSlug, club, identity, onForget, onSwitch }: { clubSlug: string; club: HomeClub; identity: PublicIdentity; onForget: () => void; onSwitch: (token: string) => void }) {
  const { home, error, retry, retrying } = useHome(clubSlug, identity.token);
  const [addingPerson, setAddingPerson] = useState(false);
  // Onglet demandé, retenu tant que l'identité n'a pas changé : il est marqué tout de suite.
  const [asked, setAsked] = useState<{ from: PublicIdentity; licencieId: string } | null>(null);
  const center = useActionCenter(clubSlug, identity.token);

  if (error instanceof ApiError && error.isUnauthorized) {
    return <ErrorState title="Lien personnel expiré" description="Ton lien a été remplacé ou révoqué. Demande un nouveau lien." action={<Button onClick={onForget}>Demander un nouveau lien</Button>} />;
  }

  const person = home?.licencie ?? identity.licencie;
  /** Une seule des deux lectures suffit : l'accueil, ou ce que les réponses disent déjà de la personne. */
  const shown = home ?? homeFromCenter(center.data, identity.licencie.id);
  const switching = asked?.from === identity;
  const activeId = switching ? asked.licencieId : identity.licencie.id;
  const severalPeople = (center.data?.people.length ?? 0) > 1;
  const canAdd = center.data?.canAddRelative ?? false;
  const coachTeams = shown?.teams.filter((t) => t.relation === "COACH") ?? [];
  const playerTeams = shown?.teams.filter((t) => t.relation === "PLAYER") ?? [];
  // Une entrée par équipe (coach d'abord) : coacher et jouer dans la même équipe ne donne qu'un bouton.
  const myTeams = [...coachTeams.map((t) => ({ id: t.id, name: t.name, coach: true })), ...playerTeams.map((t) => ({ id: t.id, name: t.name, coach: false }))].filter((t, i, all) => all.findIndex((o) => o.id === t.id) === i);
  const roleLine = [
    ...playerTeams.map((t) => `joue en ${t.name}`),
    ...coachTeams.map((t) => `coach ${t.name}`),
    home?.roles.coordinator ? "coordinateur" : null,
    home?.roles.admin ? "admin" : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <LinkEndNotice clubSlug={clubSlug} endsOn={home?.personalLinkEndsOn} />
      <AdoptLinksNotice />
      <header className="enter text-reflow flex flex-col gap-2">
        <h1 className="type-title text-foreground">Ta semaine au club</h1>
        {/* Plusieurs personnes : les pastilles disent déjà qui, et en quelle équipe. */}
        {home && !switching && !severalPeople && (center.data || center.failed) ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-reflow text-[17px] leading-snug text-muted">
              {person.firstName} {person.lastName}
              {roleLine.length ? <span>, {roleLine.join(", ")}</span> : null}
            </p>
            {canAdd ? (
              <Button variant="ghost" icon={<UserPlus />} onClick={() => setAddingPerson(true)} className="-ml-3 px-3">
                Ajouter un enfant
              </Button>
            ) : null}
          </div>
        ) : null}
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
        <ErrorState
          title="Accueil indisponible"
          description={shown ? "Une partie de la page manque. À réessayer dans un instant." : error.message}
          action={
            <Button loading={retrying} onClick={retry}>
              Réessayer
            </Button>
          }
        />
      ) : null}
      {shown && !switching ? (
        <PersonContent key={identity.token} clubSlug={clubSlug} club={club} identity={identity} home={shown} homeState={home ? "read" : error ? "failed" : "loading"} center={center} myTeams={myTeams} />
      ) : error ? null : (
        <ListSkeleton rows={5} />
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

/** L'accueil d'après les seules réponses, en attendant le reste (ou s'il est en panne) : ses équipes, rien d'inventé. */
function homeFromCenter(data: ActionCenterState["data"], licencieId: string): PublicHomeDto | null {
  const person = data?.people.find((p) => p.licencieId === licencieId);
  if (!person) return null;
  const { firstName, lastName, coachTeams, playerTeams } = person;
  return {
    licencie: { id: licencieId, firstName, lastName },
    personalLinkEndsOn: null,
    roles: { coach: coachTeams.length > 0, coordinator: false, admin: false },
    teams: [...coachTeams.map((t) => ({ ...t, relation: "COACH" as const })), ...playerTeams.map((t) => ({ ...t, relation: "PLAYER" as const }))],
    upcoming: [],
    recentResults: [],
    tableDuties: [],
  };
}

/** Tout ce qui dépend de la personne affichée. */
function PersonContent({ clubSlug, club, identity, home, homeState, center, myTeams }: { clubSlug: string; club: HomeClub; identity: PublicIdentity; home: PublicHomeDto; /** `read` : `home` vient de l'API ; sinon il est tiré des réponses. */ homeState: "read" | "loading" | "failed"; center: ActionCenterState; myTeams: MyTeam[] }) {
  const { viewer } = usePublicIdentity();
  const [now] = useState(() => new Date());
  const base = `/public/${clubSlug}`;
  const { timezone } = club;
  const complete = homeState === "read" && center.data !== null;
  const mine = center.data ? forPerson(center.data, identity.licencie.id) : null;
  const replies = useReplies(clubSlug, center);
  const conflicts = mine ? openConflicts(mine.matchConflicts, mine.actions, (a) => center.answers[actionKey(a)] ?? a.currentResponse) : [];

  const entries = buildEntries(home, mine);
  const next = nextMatchEntry(entries, now);
  /** La liste, sans le match de la photo : ses réponses sont déjà sous la photo. */
  const later = entries.filter((entry) => entry.key !== next?.key);
  const waiting = waitingAnswers(later, replies);
  const coaches = home.teams.some((t) => t.relation === "COACH");
  const plays = home.teams.some((t) => t.relation === "PLAYER");
  // À répondre, puis ceux qui ont une réponse, puis ceux qui sont clos.
  const polls = (mine?.actions ?? []).filter((a): a is PollAction => a.type === "CLUB_POLL").sort((a, b) => Number(b.open) - Number(a.open) || Number(isPollDone(a)) - Number(isPollDone(b)));

  const staff = home.roles.coach || home.roles.admin;
  const shortcuts: { href: string; label: string; icon: React.ReactNode }[] = [
    ...(home.roles.coach ? [{ href: `${base}/sondages/nouveau`, label: "Nouveau sondage", icon: <Vote /> }] : []),
    // La première équipe est derrière l'onglet « Équipe ».
    ...myTeams.slice(1).map((t) => ({ href: `${base}/equipes/${t.id}`, label: `${t.coach ? "Fiche équipe" : "Mon équipe"} ${t.name}`, icon: <Users /> })),
    ...(staff ? [{ href: `${base}/entrainements`, label: "Entraînements", icon: <Dumbbell /> }] : []),
    ...(staff ? [{ href: `${base}/sondages`, label: "Sondages", icon: <Vote /> }] : []),
    ...(home.roles.coach ? [{ href: `${base}/derogations/nouvelle`, label: "Demander une dérogation", icon: <CalendarPlus /> }] : []),
    ...(staff || home.roles.coordinator ? [{ href: `${base}/derogations`, label: "Dérogations", icon: <CalendarClock /> }] : []),
    ...(home.roles.admin ? [{ href: `${base}/taches-coachs`, label: "Tâches coachs", icon: <ListChecks /> }] : []),
    // « Mon compte » est sous les initiales, en haut de la page.
    ...(home.roles.coach && !isAccountToken(identity.token) ? [{ href: `${base}/compte`, label: "Créer mon compte", icon: <UserRound /> }] : []),
  ];

  return (
    <>
      {homeState === "read" && home.teams.length === 0 ? (
        <Notice tone="info">
          Aucune équipe n&apos;est encore associée à ton profil. Un responsable du club peut t&apos;ajouter à ton équipe {home.roles.coach ? "ou à celles que tu coaches " : ""}depuis la liste des joueurs.
        </Notice>
      ) : null}
      <HomeMatchConflicts conflicts={conflicts} timezone={timezone} base={base} named={(center.data?.people.length ?? 0) > 1} />

      {/* Téléphone : une colonne, dans l'ordre du plan 42. Ordinateur : le planning à gauche, ce qui est court à droite. */}
      <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-4">
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
          {next ? (
            <NextMatchCard match={next.item.entry.match} href={`${base}/matchs/${next.item.entry.match.id}`} club={{ name: club.name, logoUrl: club.logoUrl }} timezone={timezone}>
              {next.actions.length || next.duties.length ? <NextMatchPanel entry={next} replies={replies} timezone={timezone} base={base} /> : null}
            </NextMatchCard>
          ) : homeState === "loading" ? (
            <Skeleton className="h-88 w-full rounded-[var(--radius-xl)]" />
          ) : null}
          <SeasonCard clubSlug={clubSlug} clubName={club.name} token={identity.token} licencieId={identity.licencie.id} teams={myTeams} base={base} />
          <div className="surface-card divide-y divide-border px-4 empty:hidden sm:px-5">
            <ClubSpaceEntry viewer={viewer} clubSlug={clubSlug} className="row-link flex min-h-16 w-full items-center gap-3 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">Administration du club</span>
                <span className="text-reflow block text-sm text-muted">{viewer?.isClubAdmin ? "Suivi, organisation, réglages" : "L'espace de gestion du club"}</span>
              </span>
              <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
            </ClubSpaceEntry>
            {/* Checklist hebdomadaire des coachs (demande du club, 2026-11-30). */}
            <CoachChecklist clubSlug={clubSlug} token={identity.token} isCoach={home.roles.coach} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-9 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <section aria-labelledby="planning-title" className="flex min-w-0 flex-col gap-3">
            <SectionHeader
              id="planning-title"
              title={
                <>
                  Mon planning{" "}
                  {waiting > 0 ? (
                    <span className="type-numeric inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] tracking-normal text-accent-ink">
                      {waiting}
                      <span className="sr-only"> réponse{waiting > 1 ? "s" : ""} attendue{waiting > 1 ? "s" : ""}</span>
                    </span>
                  ) : null}
                </>
              }
              action={
                /* Retour du club, 2026-10-10 : le planning doit rester bien visible, il est beaucoup cliqué. */
                <Link href={`${base}/planning`} aria-label="Tout voir : planning complet" className="row-link -my-2 inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-sm font-medium text-muted hover:text-foreground">
                  Tout voir
                  <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4" />
                </Link>
              }
            />
            {center.failed && !center.data ? (
              // Jamais de vide : on pourrait croire qu'il n'y a rien à confirmer.
              <ErrorState title="Réponses indisponibles" description="Tes convocations et tes réponses sont peut-être en attente. Vérifie ta connexion, puis réessaie." action={<Button loading={center.retrying} onClick={center.reload}>Réessayer</Button>} />
            ) : null}
            {later.length ? (
              <HomePlanning entries={later} base={base} clubName={club.name} timezone={timezone} replies={replies} named={home.teams.length > 1 || coaches} mixed={coaches && plays} />
            ) : complete ? (
              <EmptyState compact icon={<CalendarDays />} title={next ? "Rien d'autre de prévu" : "Rien de prévu"} description={home.teams.length ? "Les prochains matchs (publiés par la FFBB) et les entraînements de tes équipes apparaîtront ici." : "Ton agenda s'affichera dès qu'une équipe sera associée à ton profil."} />
            ) : null}
            {/* L'autre lecture arrive : la liste n'est pas finie, jamais « Rien de prévu ». */}
            {homeState === "loading" || (!center.data && !center.failed) ? <ListSkeleton rows={later.length ? 1 : 3} part /> : null}
          </section>

          {polls.length ? (
            <section aria-label={polls.length > 1 ? "Sondages" : "Sondage"}>
              <ul className="surface-card divide-y divide-border px-4 sm:px-5">
                {polls.map((a) => (
                  <li key={a.poll.id}>
                    <PollActionCard action={a} timezone={timezone} href={`${base}/sondages/${a.poll.id}`} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <PollResultCards results={mine?.pollResults ?? []} clubSlug={clubSlug} timezone={timezone} />
          {/* Un coach a forcément un compte (demande du club, 2026-12-25) ; les autres peuvent encore venir par un lien personnel. */}
          {homeState === "read" && !home.roles.coach && !isAccountToken(identity.token) ? (
            <Notice tone="info" title="Crée ton compte">
              Les liens personnels vont être remplacés par des comptes (email et mot de passe), un par personne : chaque parent peut avoir le sien.{" "}
              <Link href={`${base}/compte`} className="font-medium underline underline-offset-4">
                Créer mon compte
              </Link>
            </Notice>
          ) : null}
          <RecentMatches results={home.recentResults} base={base} clubName={club.name} />
        </div>

        {shortcuts.length ? (
          <section aria-labelledby="shortcuts-title" className="flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-start-2 lg:pt-5">
            <SectionHeader id="shortcuts-title" title="Raccourcis" />
            <ul className="surface-card divide-y divide-border px-4 sm:px-5">
              {shortcuts.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} data-press className="row-link flex min-h-12 items-center gap-3 py-3">
                    <span aria-hidden className="inline-flex text-muted [&_svg]:size-5 [&_svg]:stroke-[1.6]">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1 font-medium text-foreground">{item.label}</span>
                    <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
