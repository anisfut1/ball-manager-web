"use client";

import { CoachReminder } from "./CoachReminder";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardCheck, Dumbbell, MapPin, UserPlus } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { publicTeamLife, type ActionCenterActionDto, type ActionCenterDto, type ConvocationResponseValue, type MatchAvailabilityValue, type TrainingResponseValue } from "@/lib/api/teamLife";
import { getDeviceTokens, removeDeviceTokens } from "@/lib/publicToken";
import { countsSummary, locationLabel, relativeDay, timeOf } from "./labels";
import { actionKey, actionStatus, byUrgency, isAnswerable, type AnswerableAction, type LocalAnswers } from "./action-status";
import { DoneRow } from "./DoneRow";
import { AvailabilityCard, CoachMatchCard, ConvocationCard, LaundryDutyCard, type LaundryDutyAction } from "./MatchActionCards";
import { PollActionCard } from "@/features/polls/PollActionCard";
import { ResponseButtons } from "./ResponseButtons";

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
  const [toast, setToast] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = useCallback((next: { tone: "success" | "danger"; message: string }) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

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
      try {
        await send(token);
      } catch {
        setAnswer(key, previous);
        showToast({ tone: "danger", message: "Impossible d'enregistrer la réponse." });
      } finally {
        setSaving((s) => ({ ...s, [key]: false }));
      }
    },
    [answers, data, setAnswer, showToast, tokens],
  );

  /** « J'ai vu » (maillots) : optimiste, retour en arrière si l'envoi échoue. */
  const markSeen = async (key: string, action: LaundryDutyAction) => {
    if (!data) return;
    const person = data.people.find((p) => p.licencieId === action.licencieId);
    const token = person ? tokens[person.tokenIndex] : undefined;
    if (!token) return;
    setAnswer(key, "SEEN");
    setSaving((s) => ({ ...s, [key]: true }));
    try {
      await publicTeamLife.markLaundrySeen(clubSlug, token, action.match.id);
    } catch {
      setAnswer(key, null);
      showToast({ tone: "danger", message: "Impossible d'enregistrer la réponse." });
    } finally {
      setSaving((s) => ({ ...s, [key]: false }));
    }
  };

  if (failed && !data) {
    // Fiche d'un match : bloc secondaire. Accueil : jamais de vide, on pourrait croire qu'il n'y a rien à confirmer.
    if (matchId) return null;
    return <ErrorState title="Impossible de charger ce que tu as à faire" description="Tes convocations et tes réponses sont peut-être en attente. Vérifie ta connexion, puis réessaie." action={<Button onClick={reload}>Réessayer</Button>} />;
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
  // Place décidée au chargement : un élément auquel on vient de répondre passe en vert SUR PLACE et ne rejoint « Déjà fait » qu'au prochain passage.
  const settled = actions.filter((a) => actionStatus(a) === "done");
  const open = [
    ...actions.filter((a) => actionStatus(a) === "todo" || a.type === "COACH_TRAINING_SUMMARY").sort(byUrgency),
    // À lire seulement (sondage clos, convocation d'un match annulé) : après ce qui attend une réponse.
    ...actions.filter((a) => actionStatus(a) === "info" && a.type !== "COACH_TRAINING_SUMMARY"),
  ];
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

  return (
    <section id={matchId ? "convocation" : undefined} aria-labelledby="todo-title" className="flex scroll-mt-24 flex-col gap-4">
      <SectionHeader
        id="todo-title"
        title={matchId ? "Pour ce match" : remaining > 0 ? `À faire · ${remaining}` : "À faire"}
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
        <Card className="flex items-center gap-3">
          <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success [&_svg]:size-5">
            <CheckCircle2 />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-medium text-foreground">Tout est à jour</p>
            <p className="type-meta">{actions.length ? "Tout ce qui était demandé est fait." : "Aucune réponse attendue pour le moment."}</p>
          </div>
        </Card>
      ) : null}

      {open.length ? (
        <ul className="stagger flex flex-col gap-3">
          {open.map((a) => (
            <li key={actionKey(a)}>
              <DoneShell done={actionStatus(a, answers) === "done"}>{renderItem(a)}</DoneShell>
            </li>
          ))}
        </ul>
      ) : null}

      {settled.length ? (
        matchId ? (
          // Fiche d'un match : la carte complète, comme avant (une seule réponse à revoir, rien à replier).
          <ul className="flex flex-col gap-3">
            {settled.map((a) => (
              <li key={actionKey(a)}>
                <DoneShell done>{renderItem(a)}</DoneShell>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-success">Déjà fait · {settled.length}</h3>
            <ul className="surface-card divide-y divide-border overflow-hidden">
              {settled.map((a) => (
                <li key={actionKey(a)}>
                  <DoneRow action={a} value={isAnswerable(a) ? current(a) : null} timezone={timezone}>
                    {renderItem(a)}
                  </DoneRow>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : null}

      {toast ? <Toast tone={toast.tone} message={toast.message} /> : null}
    </section>
  );
}

/** Fait : bulle verte grisée avec « Fait », le contenu reste utilisable (changer d'avis). */
function DoneShell({ done, children }: { done: boolean; children: React.ReactNode }) {
  // Toujours le même conteneur (seul le style change) : la carte n'est jamais remontée, le focus reste en place.
  return (
    <div
      className={cn(
        "relative rounded-[var(--radius-xl)] transition-[opacity,outline-color] duration-200",
        done && "opacity-70 outline outline-2 outline-[color-mix(in_oklab,var(--success)_45%,transparent)] hover:opacity-100 focus-within:opacity-100 [&_.surface-card]:bg-success-soft",
      )}
    >
      {done ? (
        <span className="pointer-events-none absolute -top-2.5 right-4 z-10 inline-flex items-center gap-1 rounded-full bg-success px-2 py-0.5 text-xs shadow-1 font-medium text-white [&_svg]:size-3.5">
          <CheckCircle2 aria-hidden /> Fait
        </span>
      ) : null}
      {children}
    </div>
  );
}

function TrainingResponseCard({ action, timezone, value, saving, showTeam, onRespond, compact }: { action: ResponseAction; timezone: string; value: TrainingResponseValue | null; saving: boolean; showTeam: boolean; onRespond: (v: TrainingResponseValue) => void; compact?: boolean }) {
  const t = action.training;
  const place = locationLabel(t.location);
  const Wrapper = compact ? "div" : Card;
  return (
    <Wrapper className={compact ? "flex flex-col gap-3" : "flex flex-col gap-3.5"}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-surface-muted text-muted [&_svg]:size-5">
          <Dumbbell />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-reflow text-base font-medium leading-snug text-foreground">
            {action.firstName}, entraînement {relativeDay(t.startsAt, timezone)} <span className="type-numeric">{timeOf(t.startsAt, timezone)}</span>
          </p>
          <p className="type-meta mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {showTeam ? <span>{t.team.name}</span> : null}
            <span className="type-numeric">
              {timeOf(t.startsAt, timezone)}–{timeOf(t.endsAt, timezone)}
            </span>
            {place ? (
              <span className="inline-flex min-w-0 items-center gap-1 [&_svg]:size-3.5">
                <MapPin aria-hidden />
                <span className="truncate">{place}</span>
              </span>
            ) : null}
            {t.isModified ? (
              <StatusBadge size="sm" tone="warning">
                Horaire modifié
              </StatusBadge>
            ) : null}
          </p>
        </div>
      </div>
      <CoachReminder message={value === null ? action.reminderMessage : null} />
      <ResponseButtons value={value} onChange={onRespond} disabled={saving} label={`Réponse pour ${action.firstName}`} />
    </Wrapper>
  );
}

function CoachSummaryCard({ action, timezone, href }: { action: CoachAction; timezone: string; href: string }) {
  const t = action.training;
  const counts = t.counts;
  return (
    <Link href={href} className="block rounded-[var(--radius-xl)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
      <Card variant="interactive" className="flex items-center gap-3">
        <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-info-soft text-info [&_svg]:size-5">
          <ClipboardCheck />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-reflow text-[15px] font-medium text-foreground">
            {t.team.name}, entraînement {relativeDay(t.startsAt, timezone)} <span className="type-numeric">{timeOf(t.startsAt, timezone)}</span>
          </p>
          <p className="type-meta mt-0.5">{counts ? countsSummary(counts) : "Réponses de l'équipe"}</p>
        </div>
        <ArrowRight aria-hidden className="size-4 shrink-0 text-subtle" />
      </Card>
    </Link>
  );
}
