"use client";

import { CoachReminder } from "./CoachReminder";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, UserPlus } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { publicTeamLife, type ActionCenterActionDto, type ActionCenterDto, type ConvocationResponseValue, type MatchAvailabilityValue, type TrainingResponseValue } from "@/lib/api/teamLife";
import { getDeviceTokens, removeDeviceTokens } from "@/lib/publicToken";
import { DayList } from "@/features/days/DayList";
import { groupByDay } from "@/features/days/group-by-day";
import { countsSummary, locationLabel } from "./labels";
import { actionKey, actionStatus, byUrgency, isAnswerable, type AnswerableAction, type LocalAnswers } from "./action-status";
import { DoneRow } from "./DoneRow";
import { AvailabilityCard, CoachMatchCard, ConvocationCard, LaundryDutyCard, type LaundryDutyAction } from "./MatchActionCards";
import { PollActionCard } from "@/features/polls/PollActionCard";
import { ResponseButtons } from "./ResponseButtons";
import { TodoPlace, TodoRow, TodoRowContext, TodoTitle } from "./TodoRow";

type ResponseAction = Extract<ActionCenterActionDto, { type: "TRAINING_RESPONSE" }>;
type CoachAction = Extract<ActionCenterActionDto, { type: "COACH_TRAINING_SUMMARY" }>;

export interface ActionCenterState {
  data: ActionCenterDto | null;
  tokens: string[];
  /** Dernier chargement en échec (les données d'avant, s'il y en a, restent affichées). */
  failed: boolean;
  /** Réponses données depuis le chargement : partagées avec les nombres des onglets de l'accueil. */
  answers: LocalAnswers;
  setAnswer: (key: string, value: string | null) => void;
  reload: () => void;
}

/**
 * Chargement de la Home « À faire » : tous les liens de l'appareil (un par
 * personne). Partagé par « À faire », les onglets et « Mon agenda » de
 * l'accueil. Au changement de personne, les données restent affichées le
 * temps du nouveau chargement (les onglets ne disparaissent jamais).
 */
export function useActionCenter(clubSlug: string, activeToken: string): ActionCenterState {
  const [state, setState] = useState<{ data: ActionCenterDto | null; tokens: string[]; failed: boolean }>({ data: null, tokens: [], failed: false });
  const [answers, setAnswers] = useState<LocalAnswers>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const deviceTokens = [...new Set([activeToken, ...getDeviceTokens(clubSlug)])];
    publicTeamLife
      .actionCenter(clubSlug, deviceTokens)
      .then((result) => {
        if (cancelled) return;
        // Liens révoqués : oubliés sur cet appareil, sans bloquer les autres.
        if (result.invalidTokenIndexes.length) removeDeviceTokens(clubSlug, result.invalidTokenIndexes.map((i) => deviceTokens[i]!).filter(Boolean));
        setState({ data: result, tokens: deviceTokens, failed: false });
        setAnswers({});
      })
      .catch(() => !cancelled && setState((s) => ({ ...s, failed: true })));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, activeToken, attempt]);
  const setAnswer = useCallback((key: string, value: string | null) => setAnswers((a) => ({ ...a, [key]: value })), []);
  const reload = useCallback(() => {
    setState((s) => ({ ...s, failed: false }));
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, answers, setAnswer, reload };
}

/**
 * Home « À faire » (Vie d'équipe, Lot 1) : ce que le parent / joueur / coach
 * doit faire MAINTENANT, avant tout le reste — « Lina — entraînement mardi
 * 19h [Présente] [Absente] [Incertaine] », un clic, terminé. Réponse
 * optimiste : l'état change tout de suite, et revient en arrière avec un
 * message si l'envoi échoue. « Ajouter un enfant » seulement quand c'est
 * plausible (homonyme de nom de famille au club, ou déjà plusieurs enfants).
 */
export function ActionCenter({
  clubSlug,
  timezone,
  data,
  tokens,
  failed,
  answers,
  setAnswer,
  reload,
  onAddPerson,
  matchId,
}: ActionCenterState & {
  clubSlug: string;
  timezone: string;
  onAddPerson?: () => void;
  /** Page d'un match (lien de convocation, app iOS) : seulement ce que la famille a à faire pour CE match. */
  matchId?: string;
}) {
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  /** Réponse non partie : dite sous la ligne concernée, jusqu'au prochain essai (REGLES_UI.md §4). */
  const [failures, setFailures] = useState<Record<string, boolean>>({});

  /** Réponse optimiste avec le lien de l'enfant concerné ; retour en arrière + message si l'envoi échoue. */
  const respond = useCallback(
    async (action: AnswerableAction, value: string, send: (token: string) => Promise<unknown>) => {
      if (!data) return;
      const key = actionKey(action);
      const person = data.people.find((p) => p.licencieId === action.licencieId);
      const token = person ? tokens[person.tokenIndex] : undefined;
      if (!token) return;
      const previous = key in answers ? answers[key]! : action.currentResponse;
      setAnswer(key, value);
      setSaving((s) => ({ ...s, [key]: true }));
      setFailures((s) => ({ ...s, [key]: false }));
      try {
        await send(token);
      } catch {
        setAnswer(key, previous);
        setFailures((s) => ({ ...s, [key]: true }));
      } finally {
        setSaving((s) => ({ ...s, [key]: false }));
      }
    },
    [answers, data, setAnswer, tokens],
  );

  /** « J'ai vu » (maillots) : optimiste, retour en arrière si l'envoi échoue. */
  const markSeen = async (key: string, action: LaundryDutyAction) => {
    if (!data) return;
    const person = data.people.find((p) => p.licencieId === action.licencieId);
    const token = person ? tokens[person.tokenIndex] : undefined;
    if (!token) return;
    setAnswer(key, "SEEN");
    setSaving((s) => ({ ...s, [key]: true }));
    setFailures((s) => ({ ...s, [key]: false }));
    try {
      await publicTeamLife.markLaundrySeen(clubSlug, token, action.match.id);
    } catch {
      setAnswer(key, null);
      setFailures((s) => ({ ...s, [key]: true }));
    } finally {
      setSaving((s) => ({ ...s, [key]: false }));
    }
  };

  if (failed && !data) {
    // Fiche d'un match : bloc secondaire. Accueil : jamais de vide, on pourrait croire qu'il n'y a rien à confirmer.
    if (matchId) return null;
    return <ErrorState title="« À faire » indisponible" description="Tes convocations et tes réponses sont peut-être en attente. Vérifie ta connexion, puis réessaie." action={<Button onClick={reload}>Réessayer</Button>} />;
  }
  if (!data) {
    return (
      <section aria-label="À faire" className="flex flex-col gap-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-36 w-full rounded-[var(--radius-xl)]" />
      </section>
    );
  }

  const current = (a: AnswerableAction): string | null => {
    const key = actionKey(a);
    return key in answers ? answers[key]! : a.currentResponse;
  };
  const several = data.people.length > 1;
  const forMatch = (a: ActionCenterActionDto): boolean => !matchId || ((a.type === "MATCH_AVAILABILITY" || a.type === "CONVOCATION_RESPONSE" || a.type === "LAUNDRY_DUTY") && a.match.id === matchId);
  const actions = data.actions.filter(forMatch);
  // Place décidée au chargement : un élément auquel on vient de répondre reste SUR PLACE et ne rejoint « Déjà fait » qu'au prochain passage.
  const settled = actions.filter((a) => actionStatus(a) === "done");
  // Dans l'ordre du calendrier ; à la même heure, convocation puis disponibilité d'abord. Les sondages n'ont pas de jour : à la fin, ceux qui sont clos en dernier.
  const open = actions.filter((a) => actionStatus(a) !== "done").sort((a, b) => (dayOfAction(a) ?? "").localeCompare(dayOfAction(b) ?? "") || byUrgency(a, b));
  const polls = open.filter((a) => a.type === "CLUB_POLL").sort((a, b) => Number(b.open) - Number(a.open));
  const groups = groupByDay<ActionCenterActionDto>(
    open.filter((a) => a.type !== "CLUB_POLL"),
    dayOfAction,
    timezone,
  );
  if (polls.length) groups.push({ key: "polls", label: polls.length > 1 ? "Sondages" : "Sondage", items: polls });
  const remaining = actions.filter((a) => actionStatus(a, answers) === "todo").length;
  const base = `/public/${clubSlug}`;

  const renderItem = (a: ActionCenterActionDto) => {
    const key = actionKey(a);
    if (isAnswerable(a)) return renderAnswer(key, a);
    if (a.type === "COACH_TRAINING_SUMMARY") return <CoachSummaryCard action={a} timezone={timezone} href={`${base}/entrainements?equipe=${a.training.team.id}&seance=${a.training.id}`} />;
    if (a.type === "COACH_MATCH") return <CoachMatchCard action={a} timezone={timezone} base={base} />;
    if (a.type === "LAUNDRY_DUTY") return <LaundryDutyCard action={a} timezone={timezone} seen={actionStatus(a, answers) === "done"} saving={saving[key] === true} onSeen={() => void markSeen(key, a)} />;
    return <PollActionCard action={a} timezone={timezone} href={`${base}/sondages/${a.poll.id}`} />;
  };

  const renderAnswer = (key: string, a: AnswerableAction) => {
    const busy = saving[key] === true;
    if (a.type === "TRAINING_RESPONSE") {
      return <TrainingResponseCard action={a} timezone={timezone} value={current(a) as TrainingResponseValue | null} saving={busy} showTeam={several} onRespond={(v) => void respond(a, v, (token) => publicTeamLife.respond(clubSlug, token, a.training.id, v))} />;
    }
    if (a.type === "MATCH_AVAILABILITY") {
      return <AvailabilityCard action={a} timezone={timezone} value={current(a) as MatchAvailabilityValue | null} saving={busy} onRespond={(v) => void respond(a, v, (token) => publicTeamLife.respondAvailability(clubSlug, token, a.match.id, v))} />;
    }
    return <ConvocationCard action={a} timezone={timezone} value={(current(a) ?? "PENDING") as ConvocationResponseValue} saving={busy} onRespond={(v) => void respond(a, v, (token) => publicTeamLife.respondConvocation(clubSlug, token, a.match.id, v))} />;
  };

  if (matchId && actions.length === 0) return null;

  const row = (a: ActionCenterActionDto, dated: boolean) => (
    <TodoRowContext value={{ done: actionStatus(a, answers) === "done", dated }}>
      {renderItem(a)}
      {failures[actionKey(a)] ? (
        <p role="alert" className="-mt-1 pb-4 text-sm font-medium text-danger @2xl:text-right">
          Réponse non enregistrée. Vérifie ta connexion, puis réessaie.
        </p>
      ) : null}
    </TodoRowContext>
  );

  return (
    <section id={matchId ? "convocation" : undefined} aria-labelledby="todo-title" className="flex scroll-mt-24 flex-col gap-3">
      <SectionHeader
        id="todo-title"
        title={
          matchId ? (
            "Pour ce match"
          ) : (
            <>
              À faire{" "}
              {remaining > 0 ? <span className="type-numeric inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] tracking-normal text-accent-ink">{remaining}</span> : null}
            </>
          )
        }
        description={several ? `Pour ${data.people.map((p) => p.firstName).join(", ")}.` : undefined}
        action={
          data.canAddRelative && !matchId && onAddPerson ? (
            <Button variant="ghost" size="sm" icon={<UserPlus />} onClick={onAddPerson}>
              Ajouter un enfant
            </Button>
          ) : null
        }
      />

      {remaining === 0 ? (
        <Card className="flex items-center gap-3 py-4 sm:py-4">
          <Check aria-hidden className="size-5 shrink-0 text-success" />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-foreground">Tout est à jour</p>
            <p className="type-meta">{actions.length ? "Tout ce qui était demandé est fait." : "Aucune réponse attendue pour le moment."}</p>
          </div>
        </Card>
      ) : null}

      {matchId ? (
        // Fiche d'un match : la carte complète, même déjà répondue (une seule réponse à revoir, rien à replier).
        <ul className="surface-card @container overflow-hidden px-4 sm:px-5">
          {[...open, ...settled].map((a) => (
            <li key={actionKey(a)} className="border-t border-border first:border-t-0">
              {row(a, true)}
            </li>
          ))}
        </ul>
      ) : null}

      {!matchId && groups.length ? <DayList groups={groups} itemKey={actionKey} render={(a) => row(a, false)} /> : null}

      {!matchId && settled.length ? (
        <div className="mt-3 flex flex-col gap-3">
          <SectionHeader as="h3" title="Déjà fait" action={<span className="type-meta">{settled.length}</span>} />
          <ul className="surface-card @container overflow-hidden px-4 sm:px-5">
            {settled.map((a) => (
              <li key={actionKey(a)} className="border-t border-border first:border-t-0">
                <DoneRow action={a} value={isAnswerable(a) ? current(a) : null} timezone={timezone}>
                  {row(a, true)}
                </DoneRow>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** Jour auquel une action se range ; un sondage n'en a pas. */
function dayOfAction(a: ActionCenterActionDto): string | null {
  if (a.type === "CLUB_POLL") return null;
  if (a.type === "TRAINING_RESPONSE" || a.type === "COACH_TRAINING_SUMMARY") return a.training.startsAt;
  return a.type === "CONVOCATION_RESPONSE" ? a.convocation.matchSnapshot.startsAt : a.match.startsAt;
}

function TrainingResponseCard({ action, timezone, value, saving, showTeam, onRespond }: { action: ResponseAction; timezone: string; value: TrainingResponseValue | null; saving: boolean; showTeam: boolean; onRespond: (v: TrainingResponseValue) => void }) {
  const t = action.training;
  return (
    <TodoRow at={t.startsAt} until={t.endsAt} timezone={timezone} answers={<ResponseButtons value={value} onChange={onRespond} disabled={saving} label={`Réponse pour ${action.firstName}`} />}>
      <div className="flex flex-col gap-0.5">
        <TodoTitle>Entraînement, {action.firstName}</TodoTitle>
        <TodoPlace place={locationLabel(t.location)} details={[showTeam ? t.team.name : null]} />
        {t.isModified ? (
          <StatusBadge size="sm" tone="warning">
            Horaire modifié
          </StatusBadge>
        ) : null}
      </div>
      <CoachReminder message={value === null ? action.reminderMessage : null} />
    </TodoRow>
  );
}

function CoachSummaryCard({ action, timezone, href }: { action: CoachAction; timezone: string; href: string }) {
  const t = action.training;
  return (
    <Link href={href} className="row-link block">
      <TodoRow at={t.startsAt} until={t.endsAt} timezone={timezone}>
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <TodoTitle>Entraînement, {t.team.name}</TodoTitle>
            <span className="text-sm text-foreground">{t.counts ? countsSummary(t.counts) : "Réponses de l'équipe"}</span>
            <TodoPlace place={locationLabel(t.location)} />
          </div>
          <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
        </div>
      </TodoRow>
    </Link>
  );
}
