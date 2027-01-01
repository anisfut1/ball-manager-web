"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/Notice";
import { SectionHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import type { PlanningDto, PlanningEventDto, TeamOverviewDto } from "@/lib/api/teamLife";
import { convocationSummary, locationLabel, relativeDay, shortDateTime, timeOf } from "./labels";
import { displayName } from "@/lib/ui/display-name";
import { reachSummary } from "./reach";
import { AddToCalendarMenu } from "./AddToCalendarMenu";
import { PlanningView } from "./PlanningView";

import type { TeamTab } from "./team-tab";

/**
 * Page Équipe (Vie d'équipe, Lot 4) : Vue d'ensemble / Planning / Effectif.
 * Pas un CRM : prochain match, prochain entraînement, réponses attendues
 * (coach / admin) et la liste des membres. Mêmes écrans pour l'espace club
 * et l'espace public — seuls les chargeurs et les liens changent.
 */
export function TeamPageView({
  tab,
  basePath,
  timezone,
  loadOverview,
  loadPlanning,
  matchHref,
  trainingHref,
  manageTrainingsHref,
  editHref,
  calendar,
  pollsSection,
  playerHref,
  resultsSection,
}: {
  tab: TeamTab;
  /** URL de la page (sans `?vue=`) pour les onglets. */
  basePath: string;
  timezone: string;
  loadOverview: () => Promise<TeamOverviewDto>;
  loadPlanning: (period: { from: string; to: string }) => Promise<PlanningDto>;
  matchHref: (matchId: string) => string;
  /** Coach / admin : ouvrir une séance (réponses, présences). */
  trainingHref?: (training: Pick<PlanningEventDto, "id">) => string | null;
  /** Fiche d'une personne de l'équipe. */
  playerHref?: (licencieId: string) => string;
  /** Saison de l'équipe (`TeamResults`), sous les deux prochains rendez-vous. */
  resultsSection?: (team: { id: string; name: string }) => ReactNode;
  /** Coach / admin : gestion des entraînements de l'équipe. */
  manageTrainingsHref?: string;
  /** Administrateur : renommer, reclasser ou désactiver l'équipe. */
  editHref?: string;
  /** Espace public : affiche « Ajouter à mon agenda » (flux .ics des matchs de l'équipe). */
  calendar?: { clubSlug: string; clubName: string };
  /** Espace public : sondages de l'équipe, montrés seulement à qui la gère. */
  pollsSection?: ReactNode;
}) {
  const [state, setState] = useState<{ data: TeamOverviewDto | null; error: Error | null } | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadOverview()
      .then((data) => !cancelled && setState({ data, error: null }))
      .catch((err: unknown) => !cancelled && setState({ data: null, error: err instanceof Error ? err : new Error("À réessayer dans un instant.") }));
    return () => {
      cancelled = true;
    };
  }, [loadOverview, attempt]);

  if (!state) return <ListSkeleton rows={5} />;
  if (state.error || !state.data) {
    const retry = () => {
      setState(null);
      setAttempt((n) => n + 1);
    };
    return <ErrorState title="Équipe indisponible" description={state.error?.message ?? "À réessayer dans un instant."} action={<Button onClick={retry}>Réessayer</Button>} />;
  }
  const team = state.data;
  const coaches = team.roster.filter((r) => r.isCoach);
  const players = team.roster.filter((r) => !r.isCoach);
  const manageHref = team.canManage ? trainingHref : undefined;
  const href = (t: TeamTab) => (t === "apercu" ? basePath : `${basePath}?vue=${t}`);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="text-reflow">
          <h1 className="type-title text-foreground">{team.team.name}</h1>
          <p className="mt-1.5 text-[17px] leading-snug text-muted">
            {players.length} joueur{players.length > 1 ? "s" : ""}
            {coaches.length ? `, ${coaches.length} coach${coaches.length > 1 ? "s" : ""}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {calendar ? <AddToCalendarMenu clubSlug={calendar.clubSlug} clubName={calendar.clubName} teamId={team.team.id} teamName={team.team.name} /> : null}
          {editHref ? <ButtonLink href={editHref}>Modifier l&apos;équipe</ButtonLink> : null}
        </div>
      </header>
      <SegmentedControl
        label="Sections de l'équipe"
        className="w-full sm:w-auto sm:min-w-[26rem] sm:self-start"
        items={[
          { href: href("apercu"), label: "Vue d'ensemble", active: tab === "apercu" },
          { href: href("planning"), label: "Planning", active: tab === "planning" },
          { href: href("effectif"), label: "Effectif", active: tab === "effectif" },
        ]}
      />
      {tab === "planning" ? (
        <PlanningView timezone={timezone} load={loadPlanning} matchHref={matchHref} trainingHref={manageHref} />
      ) : tab === "effectif" ? (
        <RosterTab team={team} playerHref={playerHref} />
      ) : (
        <OverviewTab team={team} timezone={timezone} matchHref={matchHref} effectifHref={href("effectif")} manageTrainingsHref={team.canManage ? manageTrainingsHref : undefined} pollsSection={team.canManage ? pollsSection : undefined} resultsSection={resultsSection?.(team.team)} trainingHref={manageHref} playerHref={playerHref} />
      )}
    </div>
  );
}

function OverviewTab({ team, timezone, matchHref, effectifHref, manageTrainingsHref, pollsSection, resultsSection, trainingHref, playerHref }: { team: TeamOverviewDto; timezone: string; matchHref: (id: string) => string; effectifHref: string; manageTrainingsHref?: string; pollsSection?: ReactNode; resultsSection?: ReactNode; trainingHref?: (training: { id: string }) => string | null; playerHref?: (licencieId: string) => string }) {
  const m = team.nextMatch;
  const t = team.nextTraining;
  const coaches = team.roster.filter((r) => r.isCoach);
  const sessionHref = t ? trainingHref?.(t) : null;
  return (
    <div className="flex flex-col gap-9">
      <div className="grid gap-x-6 gap-y-9 lg:grid-cols-2">
        <Block id="prochain-match" title="Prochain match">
          {m ? (
            <>
              <div className="flex flex-col gap-1">
                <p className="text-reflow text-xl font-semibold leading-tight tracking-[-0.03em] text-foreground">{m.opponent ? `${m.isHome === false ? "À" : "Contre"} ${displayName(m.opponent)}` : "Adversaire à confirmer"}</p>
                <p className="text-[15px] text-foreground">{shortDateTime(m.startsAt, timezone)}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  {m.isHome === null ? null : <span>{m.isHome ? "Domicile" : "Extérieur"}</span>}
                  {m.venueName || m.venueAddress?.trim() ? (
                    <div className="inline-flex min-w-0 items-center gap-1 [&_svg]:size-3.5">
                      <GymAddressLink label={displayName(m.venueName)} address={m.venueAddress} className="truncate" />
                    </div>
                  ) : null}
                </div>
              </div>
              {m.convocation ? (
                <p className="border-t border-border pt-3 text-sm text-foreground">
                  {m.convocation.sent ? (
                    <>Convocation envoyée : {convocationSummary(m.convocation)}</>
                  ) : m.availability?.open ? (
                    <>Disponibilités demandées{m.availability.noResponse ? `, ${m.availability.noResponse} sans réponse` : ", tout le monde a répondu"}, convocation à préparer</>
                  ) : (
                    <>Disponibilités pas encore demandées</>
                  )}
                </p>
              ) : null}
              <div className="mt-auto flex pt-1">
                <ButtonLink href={`${matchHref(m.id)}${team.canManage ? "#vie-equipe" : ""}`} className="flex-1">
                  {team.canManage ? "Gérer le match" : "Voir le match"}
                </ButtonLink>
              </div>
            </>
          ) : (
            <p className="type-meta">Aucun match programmé</p>
          )}
        </Block>

        <Block id="prochain-entrainement" title="Prochain entraînement">
          {t ? (
            <>
              <div className="flex flex-col gap-1">
                <p className="text-xl font-semibold leading-tight tracking-[-0.03em] text-foreground first-letter:uppercase">{relativeDay(t.startsAt, timezone)}</p>
                <p className="text-[15px] text-foreground">
                  {timeOf(t.startsAt, timezone)} à {timeOf(t.endsAt, timezone)}
                </p>
                {locationLabel(t.location) ? (
                  <div className="inline-flex min-w-0 items-center gap-1 text-sm text-muted [&_svg]:size-3.5">
                    <GymAddressLink label={t.location.label} address={t.location.address} className="truncate" />
                  </div>
                ) : null}
              </div>
              {t.counts ? (
                <p className="border-t border-border pt-3 text-sm text-foreground">
                  {t.counts.present} présent{t.counts.present > 1 ? "s" : ""}, {t.counts.absent} absent{t.counts.absent > 1 ? "s" : ""}
                  {t.counts.uncertain ? `, ${t.counts.uncertain} incertain${t.counts.uncertain > 1 ? "s" : ""}` : ""}
                  {t.counts.noResponse ? `, ${t.counts.noResponse} sans réponse` : ""}
                </p>
              ) : null}
            </>
          ) : (
            <p className="type-meta">Aucun entraînement prévu dans les 30 prochains jours</p>
          )}
          {sessionHref || manageTrainingsHref ? (
            <div className="mt-auto flex flex-wrap gap-2 pt-1">
              {sessionHref ? (
                <ButtonLink href={sessionHref} className="flex-1">
                  Voir la séance
                </ButtonLink>
              ) : null}
              {manageTrainingsHref ? (
                <ButtonLink href={manageTrainingsHref} aria-label="Gérer les entraînements" className="flex-1">
                  Gérer
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
        </Block>
      </div>

      {resultsSection}

      {pollsSection}

      <section aria-labelledby="encadrement" className="flex flex-col gap-3">
        <SectionHeader
          id="encadrement"
          title="Encadrement"
          action={
            <Link href={effectifHref} scroll={false} className="row-link -mb-2.5 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
              Voir l&apos;effectif <Chevron />
            </Link>
          }
        />
        {coaches.length ? <PeopleList people={coaches} playerHref={playerHref} /> : <p className="surface-card type-meta p-5">Aucun coach rattaché à cette équipe (liste des joueurs)</p>}
      </section>
    </div>
  );
}

const Chevron = () => <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />;

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <SectionHeader id={id} title={title} />
      <Card className="flex flex-1 flex-col gap-3">{children}</Card>
    </section>
  );
}

type Member = TeamOverviewDto["roster"][number];

/** Une ligne par personne ; elle ouvre sa fiche quand l'écran sait où elle se trouve. */
function PeopleList({ people, playerHref }: { people: Member[]; playerHref?: (licencieId: string) => string }) {
  return (
    <ul className="surface-card divide-y divide-border px-4 sm:px-5">
      {people.map((r) => {
        const name = `${r.licencie.firstName} ${r.licencie.lastName}`;
        const href = playerHref?.(r.licencie.id);
        const content = (
          <>
            <PersonAvatar name={name} src={r.licencie.photoUrl} />
            <span className="min-w-0 flex-1">
              <span className="text-reflow block text-[15px] font-semibold text-foreground">{name}</span>
              {r.isCoach ? <span className="block text-[13px] text-muted">Coach</span> : null}
              {r.attendance && r.attendance.sessions > 0 && !r.isCoach ? <span className={cn("block text-[13px]", r.attendance.absent >= 3 ? "text-danger" : "text-muted")}>{attendanceLabel(r.attendance)}</span> : null}
            </span>
            {/* Coach joignable : rien à signaler, le nom garde la place. */}
            {r.reachable == null || (r.isCoach && r.reachable) ? null : (
              <StatusBadge size="sm" tone={r.reachable ? "success" : "warning"}>
                {r.reachable ? "Joignable" : "Pas connecté"}
              </StatusBadge>
            )}
            {href ? <Chevron /> : null}
          </>
        );
        const row = "flex min-h-16 items-center gap-3 py-2.5";
        return (
          <li key={r.licencie.id}>
            {href ? (
              <Link href={href} className={cn("row-link", row)}>
                {content}
              </Link>
            ) : (
              <div className={row}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** « 2 absences · 1 retard » ; « Toujours là » si rien n'a été noté sur les séances relevées. */
export function attendanceLabel(a: { absent: number; late: number }): string {
  const parts = [a.absent ? `${a.absent} absence${a.absent > 1 ? "s" : ""}` : null, a.late ? `${a.late} retard${a.late > 1 ? "s" : ""}` : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "Toujours là";
}

function RosterTab({ team, playerHref }: { team: TeamOverviewDto; playerHref?: (licencieId: string) => string }) {
  if (!team.roster.length) return <EmptyState title="Effectif vide" description="Aucun licencié actif n'est rattaché à cette équipe (liste des joueurs)" />;
  const coaches = team.roster.filter((r) => r.isCoach);
  const players = team.roster.filter((r) => !r.isCoach);
  const reach = reachSummary(team.roster);
  // Assiduité (coach / admin) : séances où le coach a relevé la présence, les plus récentes.
  const sessions = team.roster.find((r) => r.attendance)?.attendance?.sessions ?? null;
  return (
    <div className="flex flex-col gap-6">
      {reach?.detail ? (
        <Notice tone="warning" title={reach.title}>
          {reach.detail}
        </Notice>
      ) : reach ? (
        <p className="type-meta">{reach.title}</p>
      ) : null}
      {sessions !== null ? (
        <p className="type-meta">
          {sessions === 0
            ? "Assiduité : aucune séance relevée pour l'instant (page Entraînements, « Dernières séances »)."
            : `Assiduité sur ${sessions === 1 ? "la dernière séance relevée" : `les ${sessions} dernières séances relevées`}.`}
        </p>
      ) : null}
      {coaches.length ? (
        <section aria-labelledby="effectif-coachs" className="flex flex-col gap-3">
          <SectionHeader id="effectif-coachs" title="Encadrement" />
          <PeopleList people={coaches} playerHref={playerHref} />
        </section>
      ) : null}
      {players.length ? (
        <section aria-labelledby="effectif-joueurs" className="flex flex-col gap-3">
          <SectionHeader id="effectif-joueurs" title="Joueurs" />
          <PeopleList people={players} playerHref={playerHref} />
        </section>
      ) : null}
    </div>
  );
}
