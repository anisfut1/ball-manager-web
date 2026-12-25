"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, CalendarX2, ChevronRight, Dumbbell, MapPin, Pencil } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage, Select } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { groupByDay } from "@/features/public-home/group-by-day";
import type { TrainingOccurrenceDto, TrainingSeriesDto } from "@/lib/api/teamLife";
import { addDaysToDateString, todayInTimezone } from "@/lib/timezone";
import type { VenueOption } from "./LocationPicker";
import { CancelPeriodSheet } from "./CancelPeriodSheet";
import { CoachCarousel } from "./CoachCarousel";
import { OccurrenceSheet } from "./OccurrenceSheet";
import { SeriesEditSheet } from "./SeriesEditSheet";
import { TrainingPlannerSheet } from "./TrainingPlannerSheet";
import { countsSummary, dayOf, formatDateKey, locationLabel, seasonEndKey, seriesLabel, timeOf } from "./labels";
import type { TeamLifeClient } from "./team-life-client";
import { zonedIso } from "@/features/derogation-requests/labels";

/** Séances affichées : les 4 prochaines semaines. */
const UPCOMING_DAYS = 28;
/** Séances passées : les 2 dernières d'abord, puis 10 de plus à chaque appui, pour rattraper un relevé oublié. */
const PAST_DAYS = 119; // l'API refuse plus de 120 jours
const PAST_SHOWN = 2;
const PAST_STEP = 10;

/**
 * Entraînements d'une équipe (coach / admin), mêmes écrans dans l'espace
 * club et l'espace public : créneaux de la semaine (planifier, modifier à
 * partir d'une date, arrêter), puis prochaines séances avec les réponses
 * reçues ; une séance s'ouvre en détail (qui vient, annuler, modifier).
 */
export function TeamTrainingsManager({
  client,
  teams,
  timezone,
  loadVenues,
  initialTeamId,
  initialOccurrenceId,
  matchHref,
}: {
  client: TeamLifeClient;
  teams: { id: string; name: string }[];
  timezone: string;
  loadVenues: () => Promise<VenueOption[]>;
  initialTeamId?: string | null;
  initialOccurrenceId?: string | null;
  matchHref: (matchId: string) => string;
}) {
  const [teamId, setTeamId] = useState(() => (initialTeamId && teams.some((t) => t.id === initialTeamId) ? initialTeamId : (teams[0]?.id ?? "")));
  const [venues, setVenues] = useState<VenueOption[]>([]);
  const [data, setData] = useState<{ teamId: string; series: TrainingSeriesDto[]; trainings: TrainingOccurrenceDto[]; past: TrainingOccurrenceDto[]; error: string | null } | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [planning, setPlanning] = useState(false);
  const [cancellingPeriod, setCancellingPeriod] = useState(false);
  const [pastShown, setPastShown] = useState({ teamId, count: PAST_SHOWN });
  const [boardVersion, setBoardVersion] = useState(0);
  const [editing, setEditing] = useState<TrainingSeriesDto | null>(null);
  const [openOccurrence, setOpenOccurrence] = useState<string | null>(initialOccurrenceId ?? null);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const today = todayInTimezone(timezone);
  const team = teams.find((t) => t.id === teamId);

  useEffect(() => {
    let cancelled = false;
    loadVenues()
      .then((v) => !cancelled && setVenues(v))
      .catch(() => undefined); // Pas de liste de gymnases : saisie libre du lieu.
    return () => {
      cancelled = true;
    };
  }, [loadVenues]);

  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    const from = new Date().toISOString();
    const to = zonedIso(addDaysToDateString(todayInTimezone(timezone), UPCOMING_DAYS), "00:00", timezone);
    const pastFrom = new Date(Date.now() - PAST_DAYS * 86_400_000).toISOString();
    Promise.all([client.listSeries(teamId), client.listTrainings(teamId, { from, to }), client.listTrainings(teamId, { from: pastFrom, to: from })])
      .then(([s, t, p]) => {
        if (cancelled) return;
        const past = p.trainings.filter((x) => x.status === "scheduled").sort((a, b) => b.startsAt.localeCompare(a.startsAt));
        setData({ teamId, series: s.series, trainings: t.trainings, past, error: null });
      })
      .catch((err: unknown) => !cancelled && setData({ teamId, series: [], trainings: [], past: [], error: err instanceof Error ? err.message : "Chargement impossible." }));
    return () => {
      cancelled = true;
    };
  }, [client, teamId, timezone, reloadCount]);

  const reload = useCallback(() => {
    setReloadCount((n) => n + 1);
    setBoardVersion((n) => n + 1);
  }, []);
  const flash = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  }, []);

  async function stop(series: TrainingSeriesDto) {
    const ok = await confirm({
      title: "Arrêter ce créneau ?",
      description: `${seriesLabel(series)} : plus de séance à partir d'aujourd'hui. Les séances où quelqu'un a déjà répondu restent visibles, marquées « annulées ».`,
      confirmLabel: "Arrêter le créneau",
      destructive: true,
    });
    if (!ok) return;
    setActionError(null);
    try {
      await client.stopSeries(series.id, today);
      flash("Créneau arrêté.");
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  if (teams.length === 0) {
    return <EmptyState icon={<Dumbbell />} title="Aucune équipe à gérer" description="Les entraînements se planifient pour les équipes que tu coaches. Un administrateur du club peut t'y associer depuis la liste des joueurs." />;
  }

  const loading = !data || data.teamId !== teamId;
  const upcoming = data?.trainings ?? [];
  const pastCount = pastShown.teamId === teamId ? pastShown.count : PAST_SHOWN;

  return (
    <div className="flex flex-col gap-8">
      {teams.length > 1 ? (
        <Select aria-label="Équipe" value={teamId} onChange={(e) => setTeamId(e.target.value)} className="sm:max-w-xs">
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      ) : null}

      {loading ? (
        <ListSkeleton rows={4} />
      ) : data.error ? (
        <ErrorState title="Entraînements indisponibles" description={data.error} />
      ) : (
        <>
          <CoachCarousel key={teamId} client={client} teamId={teamId} version={boardVersion} timezone={timezone} matchHref={matchHref} onOpenTraining={setOpenOccurrence} />

          <section aria-labelledby="series-title" className="flex flex-col gap-3">
            <SectionHeader
              id="series-title"
              title="Créneaux de la semaine"
              description={team ? `Les entraînements habituels de ${team.name}.` : undefined}
              action={
                data.series.length ? (
                  <Button variant="secondary" size="sm" icon={<CalendarPlus />} onClick={() => setPlanning(true)}>
                    Ajouter
                  </Button>
                ) : null
              }
            />
            {data.series.length === 0 ? (
              <Card className="flex flex-col items-start gap-3">
                <div>
                  <p className="text-[15px] font-medium text-foreground">Aucun entraînement planifié</p>
                  <p className="type-meta mt-0.5">Indique les créneaux de la semaine une fois : les séances de toute la saison sont créées, et les joueurs peuvent répondre.</p>
                </div>
                <Button variant="primary" icon={<CalendarPlus />} onClick={() => setPlanning(true)}>
                  Planifier les entraînements
                </Button>
              </Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.series.map((s) => (
                  <li key={s.id}>
                    <Card padded={false} className="flex items-center gap-3 p-3.5">
                      <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-info-soft text-info [&_svg]:size-[18px]">
                        <Dumbbell />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="type-numeric text-[15px] font-medium text-foreground">{seriesLabel(s)}</p>
                        <p className="type-meta truncate">
                          {locationLabel(s.location) ? `${locationLabel(s.location)} · ` : ""}jusqu&apos;au {formatDateKey(s.endsOn)}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="sm" icon={<Pencil />} onClick={() => setEditing(s)}>
                          <span className="sr-only sm:not-sr-only">Modifier</span>
                        </Button>
                        <Button variant="danger-ghost" size="sm" icon={<CalendarX2 />} onClick={() => void stop(s)}>
                          <span className="sr-only sm:not-sr-only">Arrêter</span>
                        </Button>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
            {actionError ? <FormMessage tone="danger">{actionError}</FormMessage> : null}
          </section>

          {data.past.length ? (
            <section aria-labelledby="past-title" className="flex flex-col gap-3">
              <SectionHeader id="past-title" title="Dernières séances" description="Touchez une séance pour noter les retards et les absents" />
              <ul className="flex flex-col gap-2">
                {data.past.slice(0, pastCount).map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setOpenOccurrence(t.id)} className="block w-full rounded-[var(--radius-xl)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
                      <Card variant="interactive" padded={false} className="flex items-center gap-3 p-3.5">
                        <div className="w-24 shrink-0">
                          <p className="text-sm font-medium text-foreground">{capitalize(dayOf(t.startsAt, timezone))}</p>
                          <p className="type-meta type-numeric">{timeOf(t.startsAt, timezone)}</p>
                        </div>
                        <p className="min-w-0 flex-1 text-sm font-medium text-foreground">{attendanceText(t.attendance)}</p>
                        {t.attendance?.recorded ? null : (
                          <StatusBadge size="sm" tone="warning">
                            À relever
                          </StatusBadge>
                        )}
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                      </Card>
                    </button>
                  </li>
                ))}
              </ul>
              {data.past.length > pastCount ? (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setPastShown({ teamId, count: pastCount + PAST_STEP })}>
                  Voir les séances précédentes
                </Button>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="sessions-title" className="flex flex-col gap-3">
            <SectionHeader id="sessions-title" title="Prochaines séances" description="Réponses reçues des joueurs. Touchez une séance pour voir qui vient, l'annuler ou la modifier." />
            <Button variant="secondary" size="sm" icon={<CalendarX2 />} className="self-start" onClick={() => setCancellingPeriod(true)}>
              Annuler une période
            </Button>
            {upcoming.length === 0 ? (
              <p className="type-meta">Aucune séance dans les 4 prochaines semaines.</p>
            ) : (
              <ol className="flex flex-col gap-5">
                {groupByDay(upcoming, (t) => t.startsAt, timezone).map((g) => (
                  <li key={g.key} className="flex flex-col gap-2">
                    <h3 className="border-b border-border pb-1.5 text-[15px] font-medium text-foreground">{g.label}</h3>
                    <ul className="flex flex-col gap-2">
                      {g.items.map((t) => (
                        <li key={t.id}>
                          <button type="button" onClick={() => setOpenOccurrence(t.id)} className="block w-full rounded-[var(--radius-xl)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
                            <Card variant="interactive" padded={false} className={cn("flex items-center gap-3 p-3.5", t.status === "cancelled" && "opacity-70")}>
                              <div className="w-12 shrink-0 text-center">
                                <p className={cn("type-numeric text-[15px] font-medium text-foreground", t.status === "cancelled" && "line-through")}>{timeOf(t.startsAt, timezone)}</p>
                                <p className="type-meta type-numeric">{timeOf(t.endsAt, timezone)}</p>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-foreground">{t.counts ? countsSummary(t.counts) : "Entraînement"}</p>
                                {locationLabel(t.location) ? (
                                  <p className="type-meta flex items-center gap-1 truncate [&_svg]:size-3.5">
                                    <MapPin aria-hidden />
                                    {locationLabel(t.location)}
                                  </p>
                                ) : null}
                              </div>
                              {t.status === "cancelled" ? (
                                <StatusBadge size="sm" tone="danger">
                                  Annulée
                                </StatusBadge>
                              ) : t.isModified ? (
                                <StatusBadge size="sm" tone="warning">
                                  Modifiée
                                </StatusBadge>
                              ) : null}
                              <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                            </Card>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      {cancellingPeriod ? (
        <CancelPeriodSheet
          client={client}
          teamId={teamId}
          today={today}
          timezone={timezone}
          onClose={() => setCancellingPeriod(false)}
          onDone={(count) => {
            flash(count > 1 ? `${count} séances annulées.` : count === 1 ? "1 séance annulée." : "Aucune séance à annuler.");
            reload();
          }}
        />
      ) : null}
      {planning && team ? (
        <TrainingPlannerSheet
          open
          onClose={() => setPlanning(false)}
          client={client}
          teamId={team.id}
          teamName={team.name}
          venues={venues}
          today={today}
          seasonEnd={seasonEndKey(today)}
          onSaved={() => {
            flash("Entraînements planifiés.");
            reload();
          }}
        />
      ) : null}
      {editing ? (
        <SeriesEditSheet
          series={editing}
          onClose={() => setEditing(null)}
          client={client}
          venues={venues}
          today={today}
          onSaved={() => {
            flash("Créneau modifié.");
            reload();
          }}
        />
      ) : null}
      {openOccurrence ? (
        <OccurrenceSheet
          occurrenceId={openOccurrence}
          onClose={() => setOpenOccurrence(null)}
          client={client}
          venues={venues}
          timezone={timezone}
          onChanged={(updated, silent) => {
            setData((d) => (d ? { ...d, trainings: d.trainings.map((t) => (t.id === updated.id ? updated : t)), past: d.past.map((t) => (t.id === updated.id ? updated : t)) } : d));
            setBoardVersion((n) => n + 1);
            if (!silent) flash(updated.status === "cancelled" ? "Séance annulée." : "Séance mise à jour.");
          }}
        />
      ) : null}
      {confirmDialog}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}

/** « 2 absents · 1 retard », « Tout le monde présent » ou « Présence non relevée ». */
function attendanceText(a: TrainingOccurrenceDto["attendance"]): string {
  if (!a || !a.recorded) return "Présence non relevée";
  const parts = [a.absent ? `${a.absent} absent${a.absent > 1 ? "s" : ""}` : null, a.late ? `${a.late} retard${a.late > 1 ? "s" : ""}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Tout le monde présent";
}

const capitalize = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
