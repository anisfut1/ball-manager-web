"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarPlus, CalendarX2, ChevronRight, Dumbbell, Plus } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { DayList, TimeMark } from "@/features/days/DayList";
import { groupByDay } from "@/features/days/group-by-day";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { ApiError } from "@/lib/api/client";
import type { CoachBoardDto, TrainingOccurrenceDto, TrainingSeriesDto } from "@/lib/api/teamLife";
import { addDaysToDateString, todayInTimezone } from "@/lib/timezone";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import type { VenueOption } from "./LocationPicker";
import { AttendanceHistory } from "./AttendanceHistory";
import { CancelPeriodSheet } from "./CancelPeriodSheet";
import { NextEvents } from "./NextEvents";
import { OccurrenceView } from "./OccurrenceView";
import { SeriesEditSheet } from "./SeriesEditSheet";
import { TrainingRemindSheet } from "./TrainingRemindSheet";
import { TrainingPlannerSheet } from "./TrainingPlannerSheet";
import { countsSummary, formatDateKey, locationLabel, longDay, seasonEndKey, seriesLabel, timeOf } from "./labels";
import type { TeamLifeClient } from "./team-life-client";
import { zonedIso } from "@/features/derogation-requests/labels";
import { useSay } from "@/lib/ui/tone";

type View = "next" | "past" | "slots";
const VIEW_PARAM: Record<View, string | null> = { next: null, past: "passes", slots: "creneaux" };
export const viewFromParam = (value: string | null | undefined): View => (value === "passes" ? "past" : value === "creneaux" ? "slots" : "next");

/** Séances affichées : les 4 prochaines semaines. */
const UPCOMING_DAYS = 28;
/** Séances passées : les 5 dernières d'abord, puis 10 de plus à chaque appui, pour rattraper un relevé oublié. */
const PAST_DAYS = 119; // l'API refuse plus de 120 jours
const PAST_SHOWN = 5;
const PAST_STEP = 10;

/**
 * Entraînements d'une équipe (coach / admin), mêmes écrans dans l'espace
 * club et l'espace public. Trois vues (plan 38) : À venir (le prochain
 * rendez-vous, puis les séances et leurs réponses), Passés (assiduité, appels
 * à relever), Créneaux (planifier, modifier à partir d'une date, arrêter). Une
 * séance ouverte remplace la liste ; le retour du navigateur la referme.
 */
export function TeamTrainingsManager({
  client,
  teams,
  timezone,
  loadVenues,
  initialTeamId,
  initialOccurrenceId,
  initialView,
  matchHref,
  header,
}: {
  client: TeamLifeClient;
  teams: { id: string; name: string }[];
  timezone: string;
  loadVenues: () => Promise<VenueOption[]>;
  initialTeamId?: string | null;
  initialOccurrenceId?: string | null;
  /** `?vue=` : « passes » ou « creneaux ». */
  initialView?: string | null;
  matchHref: (matchId: string) => string;
  /** Titre de la page : laisse la place à la séance ouverte. */
  header?: ReactNode;
}) {
  const say = useSay();
  // L'adresse d'abord : revenir d'un match rend la page d'origine du serveur, pas la vue qu'on avait.
  const params = useSearchParams();
  const asked = (key: string, fallback: string | null | undefined) => (params ? params.get(key) : (fallback ?? null));
  const knownTeam = (id: string | null) => (id && teams.some((t) => t.id === id) ? id : (teams[0]?.id ?? ""));
  const [view, setViewState] = useState<View>(() => viewFromParam(asked("vue", initialView)));
  const [teamId, setTeamId] = useState(() => knownTeam(asked("equipe", initialTeamId)));
  const [venues, setVenues] = useState<VenueOption[]>([]);
  const [data, setData] = useState<{ teamId: string; series: TrainingSeriesDto[]; trainings: TrainingOccurrenceDto[]; past: TrainingOccurrenceDto[]; error: string | null } | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [planning, setPlanning] = useState(false);
  const [cancellingPeriod, setCancellingPeriod] = useState(false);
  const [pastShown, setPastShown] = useState({ teamId, count: PAST_SHOWN });
  const [boardVersion, setBoardVersion] = useState(0);
  const [board, setBoard] = useState<{ teamId: string; data: CoachBoardDto | null; hidden: boolean; at: number } | null>(null);
  const [editing, setEditing] = useState<TrainingSeriesDto | null>(null);
  const [openOccurrence, setOpenOccurrence] = useState<string | null>(() => asked("seance", initialOccurrenceId));
  const [toast, setToast] = useState<{ message: string; tone: "success" | "danger" } | null>(null);
  /** Gardés pendant qu'une séance est ouverte ; une autre équipe repart de zéro. */
  const [active, setActive] = useState({ teamId: "", index: 0 });
  const [allSessions, setAllSessions] = useState({ teamId: "", on: false });
  const [reminding, setReminding] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const today = todayInTimezone(timezone);
  /** Sans `?equipe=` : la première. */
  const homeTeam = teams[0]?.id ?? "";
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
      .catch((err: unknown) => !cancelled && setData({ teamId, series: [], trainings: [], past: [], error: err instanceof Error ? err.message : "À réessayer dans un instant." }));
    return () => {
      cancelled = true;
    };
  }, [client, teamId, timezone, reloadCount]);

  // Prochain rendez-vous et assiduité : l'API refuse qui ne gère pas l'équipe (rien ne s'affiche) ; une panne ne cache pas le reste.
  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    client
      .coachBoard(teamId)
      .then((next) => !cancelled && setBoard({ teamId, data: next, hidden: false, at: Date.now() }))
      // Une actualisation ratée garde ce qui est déjà affiché.
      .catch((err: unknown) => !cancelled && setBoard((b) => (b?.teamId === teamId && b.data ? b : { teamId, data: null, hidden: err instanceof ApiError && err.status === 403, at: 0 })));
    return () => {
      cancelled = true;
    };
  }, [client, teamId, boardVersion]);

  // Séance ouverte : une étape de l'historique, que le bouton retour referme. `pushed` : ouverte depuis cette page.
  const pushed = useRef(false);
  const closing = useRef(false);
  const wasOpen = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const returnTo = useRef<{ id: string; top: number } | null>(null);
  const openTraining = (id: string) => {
    returnTo.current = { id, top: document.documentElement.scrollTop };
    pushed.current = true;
    rememberInUrl({ seance: id }, { push: true });
    setOpenOccurrence(id);
  };
  const closeTraining = () => {
    // Un seul retour, même en touchant deux fois.
    if (closing.current) return;
    if (pushed.current) {
      closing.current = true;
      return window.history.back();
    }
    rememberInUrl({ seance: null });
    setOpenOccurrence(null);
  };
  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      closing.current = false;
      const url = new URLSearchParams(window.location.search);
      setOpenOccurrence(url.get("seance"));
      setViewState(viewFromParam(url.get("vue")));
      const id = url.get("equipe");
      if (!id || teams.some((t) => t.id === id)) setTeamId(id ?? homeTeam);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [teams, homeTeam]);
  // Séance refermée : la liste là où on l'avait laissée.
  useEffect(() => {
    const closed = wasOpen.current && !openOccurrence;
    wasOpen.current = Boolean(openOccurrence);
    if (!closed) return;
    const from = returnTo.current;
    returnTo.current = null;
    if (from) document.documentElement.scrollTop = from.top;
    const row = from ? document.querySelector<HTMLElement>(`[data-occurrence="${CSS.escape(from.id)}"]`) : null;
    (row ?? top.current)?.focus({ preventScroll: true });
  }, [openOccurrence]);

  const setView = (next: View) => {
    setViewState(next);
    rememberInUrl({ vue: VIEW_PARAM[next] });
  };
  const chooseTeam = (id: string) => {
    setTeamId(id);
    rememberInUrl({ equipe: id });
  };

  const reload = useCallback(() => {
    setReloadCount((n) => n + 1);
    setBoardVersion((n) => n + 1);
  }, []);
  const flash = useCallback((message: string, tone: "success" | "danger" = "success") => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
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
      setActionError(err instanceof Error ? err.message : "Le créneau n'a pas pu être arrêté. À réessayer.");
    }
  }

  async function restore(id: string) {
    setRestoring(id);
    setActionError(null);
    try {
      await client.restore(id);
      flash("Séance rétablie.");
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "La séance n'a pas pu être rétablie. À réessayer.");
    } finally {
      setRestoring(null);
    }
  }

  if (teams.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState icon={<Dumbbell />} title="Aucune équipe à gérer" description={say("Les entraînements se planifient pour les équipes que tu coaches. Un administrateur du club peut t'y associer, dans ta fiche.", "Les entraînements se planifient pour les équipes qu'on coache. Un administrateur du club peut vous y associer, dans votre fiche.")} />
      </div>
    );
  }

  const loading = !data || data.teamId !== teamId;
  const pastCount = pastShown.teamId === teamId ? pastShown.count : PAST_SHOWN;
  const currentBoard = board?.teamId === teamId ? board : null;
  // La séance en tête n'est pas répétée dessous.
  const first = currentBoard?.data?.events[0];
  const upcoming = (data?.trainings ?? []).filter((t) => first?.stage !== "TRAINING" || t.id !== first.id);
  const modified = new Set((data?.trainings ?? []).filter((t) => t.isModified).map((t) => t.id));
  // Une séance annulée en cours de route n'est plus à relever.
  const past = (data?.past ?? []).filter((t) => t.status === "scheduled");
  const boardError =
    currentBoard && !currentBoard.data && !currentBoard.hidden ? (
      <ErrorState
        title={view === "past" ? "Assiduité indisponible" : "Réponses indisponibles"}
        description="Le reste de la page fonctionne."
        action={<Button onClick={() => (setBoard(null), setBoardVersion((n) => n + 1))}>Réessayer</Button>}
      />
    ) : null;
  const cancelPeriodButton = (className: string) => (
    <Button icon={<CalendarX2 />} className={className} onClick={() => setCancellingPeriod(true)}>
      Annuler une période
    </Button>
  );
  const add = (
              <div className="flex shrink-0 items-center gap-2 md:ml-auto">
                {view === "past" ? null : cancelPeriodButton("max-md:hidden")}
                <Button variant="primary" className="max-md:size-[50px] max-md:p-0" icon={<Plus />} onClick={() => setPlanning(true)}>
                  <span className="max-md:sr-only">Ajouter un créneau</span>
                </Button>
              </div>
  );
  const nothingPlanned = (
    <EmptyState
      icon={<Dumbbell />}
      title="Aucun entraînement planifié"
      description={`${say("Indique", "Indiquez")} les créneaux de la semaine une fois : les séances de toute la saison sont créées, et les joueurs peuvent répondre.`}
      action={
        <Button variant="primary" icon={<CalendarPlus />} onClick={() => setPlanning(true)}>
          Planifier les entraînements
        </Button>
      }
    />
  );

  if (openOccurrence) {
    return (
      <>
        <OccurrenceView
          key={openOccurrence}
          occurrenceId={openOccurrence}
          onClose={closeTraining}
          client={client}
          venues={venues}
          timezone={timezone}
          onChanged={(updated, silent) => {
            setData((d) => (d ? { ...d, trainings: d.trainings.map((t) => (t.id === updated.id ? updated : t)), past: d.past.map((t) => (t.id === updated.id ? updated : t)) } : d));
            setBoardVersion((n) => n + 1);
            if (!silent) flash(updated.status === "cancelled" ? "Séance annulée." : "Séance mise à jour.");
          }}
          onFailure={(message) => flash(message, "danger")}
        />
        {toast ? <Toast message={toast.message} tone={toast.tone} /> : null}
      </>
    );
  }

  return (
    <div ref={top} tabIndex={-1} className="flex flex-col gap-6 outline-none">
      {header}
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <ChoiceSegments
          label="Vue"
          value={view}
          onChange={setView}
          className="md:w-[22rem]"
          items={[
            { value: "next", label: "À venir" },
            { value: "past", label: "Passés" },
            { value: "slots", label: "Créneaux" },
          ]}
        />
        <div className="min-w-0 md:flex-1">
          {teams.length > 1 ? (
          <FilterBar
            label={team?.name ?? "Équipe"}
            resetHref={null}
            add={add}
          >
            {(close) => (
              <div className="flex flex-col gap-5">
                <TeamGrid
                  teams={teams.map((t) => ({ id: t.id, label: t.name }))}
                  selected={[teamId]}
                  onToggle={(id) => {
                    close();
                    chooseTeam(id);
                  }}
                />
              </div>
            )}
          </FilterBar>
          ) : (
            <div className="flex items-center gap-2">
              <p className="flex h-[50px] min-w-0 flex-1 items-center rounded-full bg-surface-raised px-[18px] text-base font-semibold tracking-[-0.02em] text-foreground md:h-[46px] md:flex-none">{team?.name}</p>
              {add}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={5} />
      ) : data.error ? (
        <ErrorState title="Entraînements indisponibles" description={data.error} action={<Button onClick={() => (setData(null), reload())}>Réessayer</Button>} />
      ) : view === "next" ? (
        <>
          {boardError ?? (currentBoard?.data ? <NextEvents team={team?.name ?? ""} events={currentBoard.data.events} now={currentBoard.at} modified={modified} active={active.teamId === teamId ? active.index : 0} onActive={(index) => setActive({ teamId, index })} timezone={timezone} matchHref={matchHref} onOpenTraining={openTraining} onRemind={setReminding} /> : currentBoard ? null : <ListSkeleton rows={2} part />)}
          <section aria-label="Prochaines séances" className="flex flex-col gap-3">
            {upcoming.length ? (
              <DayList
                groups={groupByDay(upcoming, (t) => t.startsAt, timezone)}
                itemKey={(t) => t.id}
                render={(t) => {
                  const off = t.status === "cancelled";
                  return (
                    <div className="flex items-center gap-3">
                    <button type="button" data-occurrence={t.id} onClick={() => openTraining(t.id)} className="row-link flex min-h-16 min-w-0 flex-1 items-center gap-4 py-3.5 text-left">
                      <TimeMark start={timeOf(t.startsAt, timezone)} end={timeOf(t.endsAt, timezone)} struck={off} />
                      <span className="min-w-0 flex-1 @2xl:grid @2xl:grid-cols-2 @2xl:gap-4">
                        <span className={cn("text-reflow block text-base font-semibold tracking-[-0.02em] text-foreground", off && "text-muted")}>{off ? "Entraînement annulé" : t.counts ? countsSummary(t.counts) : "Entraînement"}</span>
                        <span className="text-reflow block text-sm text-muted @2xl:self-center">{[off ? t.cancelReason : null, locationLabel(t.location)].filter(Boolean).join(", ")}</span>
                      </span>
                      {off ? (
                        <StatusBadge size="sm" tone="danger">
                          Annulé
                        </StatusBadge>
                      ) : t.isModified ? (
                        <StatusBadge size="sm" tone="warning">
                          Modifié
                        </StatusBadge>
                      ) : null}
                      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
                    </button>
                    {/* Ordinateur : l'action sans ouvrir la séance. Téléphone : dans la séance. */}
                    {off ? (
                      <Button size="sm" className="max-lg:hidden" loading={restoring === t.id} aria-label={`Rétablir la séance du ${longDay(t.startsAt, timezone).toLowerCase()}`} onClick={() => void restore(t.id)}>
                        Rétablir
                      </Button>
                    ) : t.counts?.noResponse ? (
                      <Button size="sm" className="max-lg:hidden" aria-label={`Relancer pour la séance du ${longDay(t.startsAt, timezone).toLowerCase()}`} onClick={() => setReminding(t.id)}>
                        Relancer
                      </Button>
                    ) : null}
                    </div>
                  );
                }}
              />
            ) : data.series.length === 0 && !first ? (
              nothingPlanned
            ) : (
              <p className="surface-card p-5 text-[15px] text-muted">{first?.stage === "TRAINING" ? "Aucune autre séance" : "Aucune séance"} dans les 4 prochaines semaines</p>
            )}
            {actionError ? <FormMessage tone="danger">{actionError}</FormMessage> : null}
            {cancelPeriodButton("bg-surface-raised md:hidden")}
          </section>
        </>
      ) : view === "past" ? (
        <div className={cn("grid gap-6", !currentBoard?.hidden && "lg:grid-cols-[1.35fr_1fr] lg:items-start")}>
          {boardError ?? (currentBoard?.data ? <AttendanceHistory history={currentBoard.data.history} all={allSessions.teamId === teamId && allSessions.on} onAll={(on) => setAllSessions({ teamId, on })} timezone={timezone} onOpenTraining={openTraining} /> : currentBoard ? null : <ListSkeleton rows={4} part />)}
          <section aria-labelledby="past-title" className="flex flex-col gap-3">
            <SectionHeader id="past-title" title="Séances passées" />
            {past.length === 0 ? (
              <p className="surface-card p-5 text-[15px] text-muted">Aucune séance passée depuis 4 mois</p>
            ) : (
              <ul className="surface-card divide-y divide-border px-4 sm:px-5">
                {past.slice(0, pastCount).map((t) => (
                  <li key={t.id}>
                    <button type="button" data-occurrence={t.id} onClick={() => openTraining(t.id)} className="row-link flex min-h-16 w-full items-center gap-3 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="text-reflow block text-base font-semibold tracking-[-0.02em] text-foreground">{longDay(t.startsAt, timezone)}</span>
                        <span className="text-reflow block text-sm text-muted">
                          {timeOf(t.startsAt, timezone)}, {attendanceText(t.attendance)}
                        </span>
                      </span>
                      {t.attendance?.recorded ? null : (
                        <StatusBadge size="sm" tone="warning">
                          À relever
                        </StatusBadge>
                      )}
                      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {past.length > pastCount ? (
              <Button className="bg-surface-raised sm:self-start" onClick={() => setPastShown({ teamId, count: pastCount + PAST_STEP })}>
                Voir les séances précédentes
              </Button>
            ) : null}
          </section>
        </div>
      ) : (
        <section aria-label="Créneaux de la semaine" className="flex flex-col gap-3">
          {data.series.length === 0 ? (
            nothingPlanned
          ) : (
            <ul className="surface-card @container divide-y divide-border px-4 sm:px-5">
              {data.series.map((s) => (
                <li key={s.id} className="flex flex-col gap-3 py-4 @xl:flex-row @xl:items-center">
                  <div className="text-reflow min-w-0 flex-1">
                    <p className="text-lg font-semibold tracking-[-0.024em] text-foreground">{seriesLabel(s)}</p>
                    <p className="text-sm text-muted">
                      {locationLabel(s.location) ? `${locationLabel(s.location)}, ` : ""}jusqu&apos;au {formatDateKey(s.endsOn)}
                    </p>
                  </div>
                  <div className="flex gap-2 [&>*]:flex-1 @xl:[&>*]:flex-none">
                    <Button onClick={() => setEditing(s)}>Modifier</Button>
                    <Button onClick={() => void stop(s)}>Arrêter</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {actionError ? <FormMessage tone="danger">{actionError}</FormMessage> : null}
          <div className="surface-card flex flex-col gap-3.5 p-5 md:hidden">
              <div>
                <p className="text-base font-semibold tracking-[-0.02em] text-foreground">Vacances, gymnase fermé ?</p>
                <p className="text-sm text-muted">Plusieurs séances d&apos;un coup, une seule notification par personne</p>
              </div>
              {cancelPeriodButton("")}
          </div>
        </section>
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
      {reminding ? <TrainingRemindSheet occurrenceId={reminding} client={client} timezone={timezone} onClose={() => setReminding(null)} onReminded={() => flash("Relance envoyée")} /> : null}
      {confirmDialog}
      {toast ? <Toast message={toast.message} tone={toast.tone} /> : null}
    </div>
  );
}

/** « 2 absents, 1 retard », « tout le monde présent » ou « présence non relevée ». */
function attendanceText(a: TrainingOccurrenceDto["attendance"]): string {
  if (!a || !a.recorded) return "présence non relevée";
  const parts = [a.absent ? `${a.absent} absent${a.absent > 1 ? "s" : ""}` : null, a.late ? `${a.late} retard${a.late > 1 ? "s" : ""}` : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "tout le monde présent";
}
