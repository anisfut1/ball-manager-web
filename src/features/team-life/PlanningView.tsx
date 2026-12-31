"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Trophy } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { cn } from "@/components/ui/cn";
import { Select } from "@/components/ui/Field";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { zonedIso } from "@/features/derogation-requests/labels";
import { matchStatusBadge } from "@/features/matches/match-display";
import { DayList, TimeMark } from "@/features/days/DayList";
import { groupByDay } from "@/features/days/group-by-day";
import type { MatchListItemDto } from "@/lib/api/matches";
import type { PlanningDto, PlanningEventDto } from "@/lib/api/teamLife";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { addDaysToDateString, todayInTimezone } from "@/lib/timezone";
import { formatDateKey, timeOf } from "./labels";

type KindFilter = "ALL" | "MATCH" | "TRAINING";

/** Semaine et filtres gardés dans l'adresse : revenir d'un match ramène où l'on était. */
function rememberInUrl(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
}

/** Lundi de la semaine demandée par l'adresse ; `null` si ce n'est pas une date. */
function weekFromUrl(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? mondayOf(value) : null;
}

/** Lundi (« AAAA-MM-JJ ») de la semaine qui contient `dateKey`. */
export function mondayOf(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDaysToDateString(dateKey, -((weekday + 6) % 7));
}

/**
 * Planning (Vie d'équipe, Lot 1) : matchs FFBB + entraînements dans une
 * seule liste, semaine par semaine, groupés par jour. Mobile d'abord : une
 * colonne, navigation semaine précédente / suivante au pouce. Mêmes écrans
 * pour l'espace club et l'espace public — seul `load` change.
 */
export function PlanningView({
  timezone,
  load,
  matchHref,
  trainingHref,
  teams,
  firstNames,
}: {
  timezone: string;
  load: (period: { from: string; to: string; teamId?: string }) => Promise<PlanningDto>;
  matchHref: (matchId: string) => string;
  /** Lien vers la gestion d'une séance (coach / admin) — sinon la séance n'est pas cliquable. */
  trainingHref?: (event: PlanningEventDto) => string | null;
  /** Filtre par équipe (espace club). */
  teams?: { id: string; name: string }[];
  /** Prénoms par équipe, quand l'appareil suit plusieurs personnes (espace public). */
  firstNames?: Record<string, string[]>;
}) {
  const params = useSearchParams();
  const thisWeek = mondayOf(todayInTimezone(timezone));
  const [week, setWeekState] = useState(() => weekFromUrl(params?.get("semaine")) ?? thisWeek);
  const [kind, setKindState] = useState<KindFilter>(() => (params?.get("type") === "matchs" ? "MATCH" : params?.get("type") === "entrainements" ? "TRAINING" : "ALL"));
  const [teamId, setTeamIdState] = useState(() => teams?.find((t) => t.id === params?.get("equipe"))?.id ?? "");
  const setWeek = (next: string) => {
    setWeekState(next);
    rememberInUrl({ semaine: next === thisWeek ? null : next });
  };
  const setKind = (next: KindFilter) => {
    setKindState(next);
    rememberInUrl({ type: next === "MATCH" ? "matchs" : next === "TRAINING" ? "entrainements" : null });
  };
  const setTeamId = (next: string) => {
    setTeamIdState(next);
    rememberInUrl({ equipe: next || null });
  };
  const [result, setResult] = useState<{ key: string; data: PlanningDto | null; error: Error | null } | null>(null);

  const [attempt, setAttempt] = useState(0);
  const requestKey = `${week}|${teamId}|${attempt}`;
  useEffect(() => {
    let cancelled = false;
    const from = zonedIso(week, "00:00", timezone);
    const to = zonedIso(addDaysToDateString(week, 7), "00:00", timezone);
    load({ from, to, teamId: teamId || undefined })
      .then((data) => !cancelled && setResult({ key: requestKey, data, error: null }))
      .catch((err: unknown) => !cancelled && setResult({ key: requestKey, data: null, error: err instanceof Error ? err : new Error("Chargement impossible.") }));
    return () => {
      cancelled = true;
    };
  }, [load, requestKey, teamId, timezone, week]);

  const loading = !result || result.key !== requestKey;
  const events = useMemo(() => (result?.data?.events ?? []).filter((e) => kind === "ALL" || e.kind === kind), [kind, result]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <ChoiceSegments
          label="Type d'événement"
          value={kind}
          onChange={setKind}
          className="md:w-[22rem]"
          items={[
            { value: "ALL", label: "Tout" },
            { value: "MATCH", label: "Matchs" },
            { value: "TRAINING", label: "Entraînements" },
          ]}
        />
          {teams && teams.length > 1 ? (
            <Select aria-label="Équipe" value={teamId} onChange={(e) => setTeamId(e.target.value)} className="md:w-auto md:min-w-48">
              <option value="">Toutes les équipes</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          ) : null}
        <div className="mt-1 flex items-center gap-2 md:ml-auto md:mt-0">
          <IconButton label="Semaine précédente" variant="secondary" onClick={() => setWeek(addDaysToDateString(week, -7))}>
            <ChevronLeft />
          </IconButton>
          <div className="min-w-0 flex-1 text-center md:min-w-44 md:flex-none" aria-live="polite">
            <p className="text-[17px] font-semibold leading-tight tracking-[-0.02em] text-foreground">{week === thisWeek ? "Cette semaine" : week === addDaysToDateString(thisWeek, 7) ? "Semaine prochaine" : `Semaine du ${formatDateKey(week).replace(/ \d{4}$/, "")}`}</p>
            <p className="text-[13px] text-muted">
              {formatDateKey(week).replace(/ \d{4}$/, "")} au {formatDateKey(addDaysToDateString(week, 6)).replace(/ \d{4}$/, "")}
            </p>
          </div>
          <IconButton label="Semaine suivante" variant="secondary" onClick={() => setWeek(addDaysToDateString(week, 7))}>
            <ChevronRight />
          </IconButton>
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : result?.error ? (
        <ErrorState title="Planning indisponible" description={result.error.message} action={<Button onClick={() => setAttempt((n) => n + 1)}>Réessayer</Button>} />
      ) : events.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarDays />}
          title="Rien de prévu cette semaine"
          description={kind === "TRAINING" ? "Aucun entraînement planifié sur cette semaine." : kind === "MATCH" ? "Aucun match cette semaine." : "Ni match ni entraînement sur cette semaine."}
          action={kind === "ALL" ? undefined : <Button onClick={() => setKind("ALL")}>Tout afficher</Button>}
        />
      ) : (
        <DayList
          groups={groupByDay(events, (e) => e.startsAt, timezone)}
          itemKey={(e) => `${e.kind}-${e.id}`}
          render={(e) => <PlanningRow event={e} timezone={timezone} href={e.kind === "MATCH" ? matchHref(e.id) : (trainingHref?.(e) ?? null)} firstNames={e.team ? firstNames?.[e.team.id] : undefined} />}
        />
      )}
    </div>
  );
}

function PlanningRow({ event, timezone, href, firstNames }: { event: PlanningEventDto; timezone: string; href: string | null; firstNames?: string[] }) {
  const cancelled = event.status === "cancelled";
  // Reporté : la rencontre n'a pas lieu à cette heure, même si le match existe toujours.
  const calledOff = cancelled || event.status === "postponed";
  const status = matchStatusBadge(event.status as MatchListItemDto["status"]);
  const isMatch = event.kind === "MATCH";
  // L'API donne l'adversaire en titre, ou « Match » quand il est inconnu.
  const title = !isMatch ? event.title : event.title === "Match" ? "Match, adversaire à confirmer" : `Match ${against(event.isHome, event.title)}`;
  const team = event.team ? (firstNames?.length ? `${event.team.name} (${firstNames.join(", ")})` : event.team.name) : null;
  const place = [displayName(event.location), isMatch && event.isHome !== null ? (event.isHome ? "à domicile" : "à l'extérieur") : null].filter(Boolean).join(", ");
  const content = (
    <>
      <TimeMark start={timeOf(event.startsAt, timezone)} end={event.endsAt ? timeOf(event.endsAt, timezone) : null} struck={calledOff} />
      <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-muted [&_svg]:size-4 [&_svg]:stroke-[1.75]">
        {isMatch ? <Trophy /> : <Dumbbell />}
      </span>
      <span className="grid min-w-0 flex-1 gap-x-6 gap-y-0.5 @2xl:grid-cols-2 @2xl:items-center">
        <span className="min-w-0">
          <span className={cn("text-reflow block text-[15px] font-semibold leading-snug", calledOff ? "text-muted line-through" : "text-foreground")}>{title}</span>
          {team ? <span className="text-reflow block text-sm text-foreground">{team}</span> : null}
        </span>
        <span className="min-w-0 text-[13px] text-muted @2xl:text-sm">
          {place ? <span className="text-reflow block">{place}</span> : null}
          {cancelled && event.cancelReason ? <span className="text-reflow block">Motif : {event.cancelReason}</span> : null}
        </span>
      </span>
      {/* Largeur fixe quand la carte est large : les lieux restent alignés, qu'il y ait un état ou non. */}
      <span className="flex shrink-0 items-center justify-end gap-3 @2xl:w-28">
        {status ? (
          <StatusBadge size="sm" tone={status.tone}>
            {status.label}
          </StatusBadge>
        ) : null}
        {href ? <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 text-subtle" /> : null}
      </span>
    </>
  );
  const row = "flex items-center gap-3 py-3.5";
  return href ? (
    <Link href={href} className={cn("row-link", row)}>
      {content}
    </Link>
  ) : (
    <div className={row}>{content}</div>
  );
}
