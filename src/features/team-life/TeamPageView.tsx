"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Dumbbell, Megaphone, Trophy } from "lucide-react";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/Notice";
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
  /** Espace public : affiche « Ajouter à mon agenda » (flux .ics des matchs de l'équipe). */
  calendar?: { clubSlug: string; clubName: string };
  /** Espace public : sondages de l'équipe, montrés seulement à qui la gère. */
  pollsSection?: ReactNode;
}) {
  const [state, setState] = useState<{ data: TeamOverviewDto | null; error: Error | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadOverview()
      .then((data) => !cancelled && setState({ data, error: null }))
      .catch((err: unknown) => !cancelled && setState({ data: null, error: err instanceof Error ? err : new Error("Chargement impossible.") }));
    return () => {
      cancelled = true;
    };
  }, [loadOverview]);

  if (!state) return <ListSkeleton rows={5} />;
  if (state.error || !state.data) return <ErrorState title="Équipe indisponible" description={state.error?.message ?? "Chargement impossible."} />;
  const team = state.data;
  const coaches = team.roster.filter((r) => r.isCoach);
  const players = team.roster.filter((r) => !r.isCoach);
  const manageHref = team.canManage ? trainingHref : undefined;
  const href = (t: TeamTab) => (t === "apercu" ? basePath : `${basePath}?vue=${t}`);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="type-eyebrow">Équipe</p>
        <h1 className="type-title">{team.team.name}</h1>
        <p className="type-meta">
          {players.length} joueur{players.length > 1 ? "s" : ""}
          {coaches.length ? ` · ${coaches.length} coach${coaches.length > 1 ? "s" : ""}` : ""}
        </p>
        {calendar ? (
          <div className="mt-2">
            <AddToCalendarMenu clubSlug={calendar.clubSlug} clubName={calendar.clubName} teamId={team.team.id} teamName={team.team.name} />
          </div>
        ) : null}
      </div>
      <SegmentedControl
        label="Sections de l'équipe"
        className="w-full sm:w-auto"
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
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="flex flex-col gap-3">
        <h2 className="type-eyebrow flex items-center gap-1.5 [&_svg]:size-3.5">
          <Trophy aria-hidden /> Prochain match
        </h2>
        {m ? (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-base font-medium text-foreground">{m.opponent ? `${m.isHome === false ? "À" : "Contre"} ${displayName(m.opponent)}` : "Adversaire à confirmer"}</p>
              <p className="type-meta type-numeric">{shortDateTime(m.startsAt, timezone)}</p>
              <div className="type-meta flex flex-wrap items-center gap-2">
                {m.isHome === null ? null : <StatusBadge size="sm" tone={m.isHome ? "accent" : "neutral"}>{m.isHome ? "Domicile" : "Extérieur"}</StatusBadge>}
                {m.venueName || m.venueAddress?.trim() ? (
                  <div className="inline-flex min-w-0 items-center gap-1 [&_svg]:size-3.5">
                    <GymAddressLink label={displayName(m.venueName)} address={m.venueAddress} className="truncate" />
                  </div>
                ) : null}
              </div>
            </div>
            {m.convocation ? (
              <p className="rounded-[var(--radius-md)] bg-surface-muted px-3 py-2 text-sm text-foreground">
                {m.convocation.sent ? (
                  <>Convocation envoyée : {convocationSummary(m.convocation)}</>
                ) : m.availability?.open ? (
                  <>Disponibilités demandées{m.availability.noResponse ? ` · ${m.availability.noResponse} sans réponse` : " · tout le monde a répondu"}, convocation à préparer</>
                ) : (
                  <>Disponibilités pas encore demandées</>
                )}
              </p>
            ) : null}
            <Link href={`${matchHref(m.id)}${team.canManage ? "#vie-equipe" : ""}`} className="inline-flex items-center gap-1 self-start text-sm font-medium text-accent-text hover:underline [&_svg]:size-4">
              {team.canManage ? "Gérer le match" : "Voir le match"} <ArrowRight aria-hidden />
            </Link>
          </>
        ) : (
          <p className="type-meta">Aucun match programmé.</p>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="type-eyebrow flex items-center gap-1.5 [&_svg]:size-3.5">
          <Dumbbell aria-hidden /> Prochain entraînement
        </h2>
        {t ? (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-base font-medium text-foreground first-letter:uppercase">{relativeDay(t.startsAt, timezone)}</p>
              <p className="type-meta type-numeric">
                {timeOf(t.startsAt, timezone)}–{timeOf(t.endsAt, timezone)}
              </p>
              {locationLabel(t.location) ? (
                <div className="type-meta inline-flex min-w-0 items-center gap-1 [&_svg]:size-3.5">
                  <GymAddressLink label={t.location.label} address={t.location.address} className="truncate" />
                </div>
              ) : null}
            </div>
            {t.counts ? (
              <p className="rounded-[var(--radius-md)] bg-surface-muted px-3 py-2 text-sm text-foreground">
                {t.counts.present} présent{t.counts.present > 1 ? "s" : ""} · {t.counts.absent} absent{t.counts.absent > 1 ? "s" : ""}
                {t.counts.uncertain ? ` · ${t.counts.uncertain} incertain${t.counts.uncertain > 1 ? "s" : ""}` : ""}
                {t.counts.noResponse ? ` · ${t.counts.noResponse} sans réponse` : ""}
              </p>
            ) : null}
          </>
        ) : (
          <p className="type-meta">Aucun entraînement prévu dans les 30 prochains jours.</p>
        )}
        {sessionHref || manageTrainingsHref ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {sessionHref ? (
              <Link href={sessionHref} className="inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline [&_svg]:size-4">
                Voir la séance <ArrowRight aria-hidden />
              </Link>
            ) : null}
            {manageTrainingsHref ? (
              <Link href={manageTrainingsHref} className="inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline [&_svg]:size-4">
                Gérer les entraînements <ArrowRight aria-hidden />
              </Link>
            ) : null}
          </div>
        ) : null}
      </Card>

      {resultsSection}

      {pollsSection}

      <Card className="flex flex-col gap-3 lg:col-span-2">
        <h2 className="type-eyebrow flex items-center gap-1.5 [&_svg]:size-3.5">
          <Megaphone aria-hidden /> Encadrement
        </h2>
        {coaches.length ? (
          <ul className="flex flex-wrap gap-3">
            {coaches.map((c) => (
              <li key={c.licencie.id}>
                <PersonLink href={playerHref?.(c.licencie.id)} className="flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] pr-2">
                  <PersonAvatar name={`${c.licencie.firstName} ${c.licencie.lastName}`} src={c.licencie.photoUrl} />
                  <span className="text-sm font-medium text-foreground">
                    {c.licencie.firstName} {c.licencie.lastName}
                  </span>
                </PersonLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-meta">Aucun coach rattaché à cette équipe (liste des joueurs).</p>
        )}
        <Link href={effectifHref} scroll={false} className="inline-flex items-center gap-1 self-start text-sm font-medium text-accent-text hover:underline [&_svg]:size-4">
          Voir l&apos;effectif <ArrowRight aria-hidden />
        </Link>
      </Card>
    </div>
  );
}

/** La ligne d'une personne ouvre sa fiche quand l'écran sait où elle se trouve. */
function PersonLink({ href, className, children }: { href?: string; className: string; children: ReactNode }) {
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:bg-surface-muted")}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

/** « 2 absences · 1 retard » ; « Toujours là » si rien n'a été noté sur les séances relevées. */
export function attendanceLabel(a: { absent: number; late: number }): string {
  const parts = [a.absent ? `${a.absent} absence${a.absent > 1 ? "s" : ""}` : null, a.late ? `${a.late} retard${a.late > 1 ? "s" : ""}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Toujours là";
}

function RosterTab({ team, playerHref }: { team: TeamOverviewDto; playerHref?: (licencieId: string) => string }) {
  if (!team.roster.length) return <EmptyState title="Effectif vide" description="Aucun licencié actif n'est rattaché à cette équipe (liste des joueurs)" />;
  const reach = reachSummary(team.roster);
  // Assiduité (coach / admin) : séances où le coach a relevé la présence, les plus récentes.
  const sessions = team.roster.find((r) => r.attendance)?.attendance?.sessions ?? null;
  return (
    <div className="flex flex-col gap-3">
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
            ? "Assiduité : aucune séance relevée pour l'instant (page Entraînements → Dernières séances)."
            : `Assiduité sur ${sessions === 1 ? "la dernière séance relevée" : `les ${sessions} dernières séances relevées`}.`}
        </p>
      ) : null}
      <ul className="flex flex-col divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface-raised">
        {team.roster.map((r) => (
          <li key={r.licencie.id}>
            <PersonLink href={playerHref?.(r.licencie.id)} className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
            <PersonAvatar name={`${r.licencie.firstName} ${r.licencie.lastName}`} src={r.licencie.photoUrl} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium text-foreground">
                {r.licencie.firstName} {r.licencie.lastName}
              </p>
              {r.attendance && r.attendance.sessions > 0 && !r.isCoach ? (
                <p className={cn("type-meta type-numeric", r.attendance.absent >= 3 ? "text-danger" : "")}>{attendanceLabel(r.attendance)}</p>
              ) : null}
            </div>
            {r.isCoach ? (
              <StatusBadge size="sm" tone="info" icon={<Megaphone />}>
                Coach
              </StatusBadge>
            ) : null}
            {/* Coach joignable : son badge suffit, le nom garde la place. */}
            {r.reachable == null || (r.isCoach && r.reachable) ? null : r.reachable ? (
              <StatusBadge size="sm" tone="success" icon={<Check />}>
                Joignable
              </StatusBadge>
            ) : (
              <StatusBadge size="sm" tone="neutral">
                Pas connecté
              </StatusBadge>
            )}
              {playerHref ? <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" /> : null}
            </PersonLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
