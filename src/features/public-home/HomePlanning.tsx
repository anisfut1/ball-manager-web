"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { DayList, TimeMark } from "@/features/days/DayList";
import { groupByDay } from "@/features/days/group-by-day";
import { clubSideLabel, matchStatusBadge } from "@/features/matches/match-display";
import { actionKey, actionStatus, byUrgency, isAnswerable, type CoachMatchAction } from "@/features/team-life/action-status";
import { CoachReminder } from "@/features/team-life/CoachReminder";
import { coachSummary } from "@/features/team-life/coach-step";
import { countsSummary, locationLabel, timeOf, upperFirst } from "@/features/team-life/labels";
import { CHANGED_TEXT, CoachMatchBlock, CoachStepLink, DutyLink, dutyText, FamilyMatchBlock, type AvailabilityAction, type FamilyMatchAction } from "@/features/team-life/MatchActionCards";
import { type Answer, useAnswer } from "@/features/team-life/use-answer";
import type { Replies } from "@/features/team-life/use-replies";
import type { HomeRelation } from "@/lib/api/publicHome";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import type { HomeEntry } from "./home-entries";

type TrainingAnswer = Extract<ActionCenterActionDto, { type: "TRAINING_RESPONSE" }>;
/** Une réponse en trois boutons, dans la ligne même ; la convocation, plus longue, a son bloc dessous. */
type QuickAnswer = TrainingAnswer | AvailabilityAction;
const isQuick = (a: HomeEntry["actions"][number]): a is QuickAnswer => a.type === "TRAINING_RESPONSE" || a.type === "MATCH_AVAILABILITY";
const isCoachMatch = (a: HomeEntry["actions"][number]): a is CoachMatchAction => a.type === "COACH_MATCH";

interface Context {
  base: string;
  clubName: string;
  timezone: string;
  replies: Replies;
  /** Plusieurs équipes, ou un coach : chaque ligne dit laquelle. */
  named: boolean;
  /** Joue et coache à la fois : chaque ligne dit à quel titre. */
  mixed: boolean;
}

interface Described {
  title: string;
  place: string | null;
  end: string | null;
  href: string | null;
  calledOff: boolean;
  badge: { label: string; tone: "danger" | "warning" } | null;
  reason: string | null;
  relations: HomeRelation[];
}

/** « U13 F contre Agde » ; « Contre Agde » quand une seule équipe est suivie. */
const matchName = (named: boolean, team: string, rest: string | null) => (rest ? (named ? `${team} ${rest}` : upperFirst(rest)) : team);

/** Une ligne, qu'elle vienne de l'agenda, d'une action ou d'un poste de table. */
function describe(entry: HomeEntry, { base, clubName, timezone, named }: Context): Described {
  const { item, actions, duties } = entry;
  const modified = actions.some((a) => (a.type === "TRAINING_RESPONSE" || a.type === "COACH_TRAINING_SUMMARY") && a.training.isModified);
  const badge: Described["badge"] = modified ? { label: "Horaire modifié", tone: "warning" } : null;
  const common = { end: null, calledOff: false, badge, reason: null, relations: [] as HomeRelation[] };

  if (item?.kind === "MATCH") {
    const { match, relations } = item.entry;
    const status = matchStatusBadge(match.status);
    return {
      ...common,
      title: matchName(named, clubSideLabel(match, clubName), against(match.isHome, match.opponentName)),
      place: displayName(match.venueLabel) || "Salle à confirmer",
      href: `${base}/matchs/${match.id}`,
      calledOff: match.status === "cancelled" || match.status === "postponed",
      badge: status ? { label: status.label, tone: status.tone === "warning" ? "warning" : "danger" } : badge,
      relations,
    };
  }
  if (item) {
    const { event, relations } = item;
    const off = { cancelled: { label: "Annulé", tone: "danger" as const }, postponed: { label: "Reporté", tone: "warning" as const } }[event.status as string];
    const team = event.team?.name ?? null;
    // Pour un match, le titre de l'API est le nom de l'adversaire (« Match » s'il est inconnu).
    const opponent = event.kind === "MATCH" && event.title !== "Match" ? against(event.isHome, event.title) : null;
    const coaches = relations.includes("COACH");
    return {
      ...common,
      title: event.kind === "MATCH" ? matchName(named, team ?? "Match", opponent) : named && team && !event.title.includes(team) ? `${event.title} ${team}` : event.title,
      place: displayName(event.location) || null,
      end: event.endsAt ? timeOf(event.endsAt, timezone) : null,
      // La page Entraînements est réservée aux coachs.
      href: event.kind === "MATCH" ? `${base}/matchs/${event.id}` : coaches && event.team ? `${base}/entrainements?equipe=${event.team.id}&seance=${event.id}` : null,
      calledOff: Boolean(off),
      badge: off ?? badge,
      reason: event.status === "cancelled" ? event.cancelReason : null,
      relations,
    };
  }
  const action = actions[0];
  if (action && (action.type === "TRAINING_RESPONSE" || action.type === "COACH_TRAINING_SUMMARY")) {
    const t = action.training;
    return { ...common, title: named ? `Entraînement ${t.team.name}` : "Entraînement", place: locationLabel(t.location), end: timeOf(t.endsAt, timezone), href: action.type === "COACH_TRAINING_SUMMARY" ? `${base}/entrainements?equipe=${t.team.id}&seance=${t.id}` : null };
  }
  if (action) {
    const m = action.match;
    return { ...common, title: matchName(named, m.team.name, m.opponent ? against(m.isHome, m.opponent) : null), place: displayName(m.venueName) || "Salle à confirmer", href: `${base}/matchs/${m.id}` };
  }
  const duty = duties[0]!;
  return { ...common, title: `${duty.teamName ?? "Match"} ${against(true, duty.opponentName)}`, place: displayName(duty.venueLabel) || null, href: `${base}/tables?match=${duty.matchId}` };
}

/** Ce qu'une ligne attend en noir : « Je confirme », « Préparer ». Un seul par jour (REGLES_UI.md §1). */
function wantsStrong(entry: HomeEntry, replies: Replies): boolean {
  return entry.actions.some((a) => (a.type === "COACH_MATCH" ? coachSummary(a).step?.strong : a.type === "CONVOCATION_RESPONSE" && !a.matchClosed && (replies.valueOf(a) ?? "PENDING") === "PENDING"));
}

/** Réponses encore attendues de la famille : le nombre à côté du titre. */
export function waitingAnswers(entries: readonly HomeEntry[], replies: Replies): number {
  return entries.flatMap((e) => e.actions).filter((a) => (a.type === "LAUNDRY_DUTY" ? !replies.seen(a) : isAnswerable(a) && actionStatus(a, { [actionKey(a)]: replies.valueOf(a) }) === "todo")).length;
}

/** « Mon planning » : l'agenda et les réponses en une seule liste, jour par jour (plan 42). */
export function HomePlanning({ entries, ...context }: { entries: HomeEntry[] } & Context) {
  const groups = groupByDay(entries, (entry) => entry.at, context.timezone);
  const strong = new Set(groups.map((g) => g.items.find((entry) => wantsStrong(entry, context.replies))?.key));
  return (
    <DayList
      groups={groups}
      itemKey={(entry) => entry.key}
      render={(entry) => {
        const quick = entry.actions.find(isQuick);
        const props = { entry, context, strong: strong.has(entry.key) };
        return quick ? <QuickRow action={quick} {...props} /> : <Row {...props} />;
      }}
    />
  );
}

function QuickRow({ action, ...props }: { action: QuickAnswer; entry: HomeEntry; context: Context; strong: boolean }) {
  const { title } = describe(props.entry, props.context);
  const answer = useAnswer(action, props.context.replies, { subject: title });
  return <Row {...props} quick={{ action, answer }} />;
}

function Row({ entry, context, strong, quick }: { entry: HomeEntry; context: Context; strong: boolean; quick?: { action: QuickAnswer; answer: Answer } }) {
  const { base, timezone, replies, mixed } = context;
  const d = describe(entry, context);
  // Une demande à la personne et une action du coach : les deux, chacune avec son bouton.
  const coach = quick ? undefined : entry.actions.find(isCoachMatch);
  const summary = coach ? coachSummary(coach) : null;
  const training = entry.actions.find((a) => a.type === "COACH_TRAINING_SUMMARY");
  const counts = training?.type === "COACH_TRAINING_SUMMARY" ? (training.training.counts ? countsSummary(training.training.counts) : "Réponses de l'équipe") : null;
  // Le reste a son propre bloc sous la ligne : convocation, maillots, match coaché où la personne joue aussi.
  const blocks = entry.actions.filter((a) => a !== quick?.action && a !== coach && a !== training);

  const isMatch = entry.key.startsWith("M:");
  const question = quick?.answer.choices && quick.action.type === "MATCH_AVAILABILITY" && !quick.answer.said ? `${quick.action.firstName} est disponible\u00a0?` : null;
  const place = quick?.answer.said ? (
    <>
      {quick.answer.said}
      {d.place ? `, ${d.place}` : null}
    </>
  ) : (
    [d.place, question].filter(Boolean).join(". ")
  );
  const figures = summary ? [summary.lead, summary.missing].filter(Boolean).join(". ") : counts;
  // Un seul bouton noir : « Je confirme » passe avant celui du coach.
  const confirming = entry.actions.some((a) => a.type === "CONVOCATION_RESPONSE" && !a.matchClosed && (replies.valueOf(a) ?? "PENDING") === "PENDING");
  /** Rien d'autre que le poste de table : la ligne entière ouvre la table. */
  const dutyOnly = !entry.item && !entry.actions.length;
  const relation = mixed && d.relations.length ? d.relations.map((r) => (r === "COACH" ? "Tu coaches" : "Ton équipe")).join(", ") : null;
  const right: ReactNode = quick?.answer.modify ?? (summary?.step ? <CoachStepLink step={summary.step} match={coach!.match} base={base} strong={strong && !confirming && summary.step.strong} /> : null);

  const head = (
    <>
      <TimeMark start={entry.at ? timeOf(entry.at, timezone) : "–"} end={d.end ?? (isMatch ? "match" : null)} struck={d.calledOff} />
      <span className="min-w-0 flex-1">
        <span className={cn("text-reflow block font-semibold leading-snug text-foreground", d.calledOff && "line-through")}>{d.title}</span>
        {place ? <span className="text-reflow block text-sm text-muted">{place}</span> : null}
        {figures ? <span className="text-reflow block text-sm text-muted">{figures}</span> : null}
        {dutyOnly ? <span className="text-reflow block text-sm font-medium text-foreground">{dutyText(entry.duties)}</span> : null}
        {relation ? <span className="block text-sm text-muted">{relation}</span> : null}
        {d.reason ? <span className="text-reflow block text-sm text-muted">Motif : {d.reason}</span> : null}
        {coach?.matchChanged ? <span className="text-reflow block text-sm font-medium text-warning">{CHANGED_TEXT}</span> : null}
        {d.badge ? (
          <StatusBadge size="sm" tone={d.badge.tone}>
            {d.badge.label}
          </StatusBadge>
        ) : null}
        {quick?.action.type === "MATCH_AVAILABILITY" && quick.action.reminded && !replies.valueOf(quick.action) ? <span className="block text-sm font-medium text-accent-text">Le coach attend ta réponse</span> : null}
      </span>
      {/* Un bouton à droite : toute la ligne reste un lien, sans le signe. */}
      {d.href && !right ? <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron mt-1 size-4 shrink-0 self-start text-subtle" /> : null}
    </>
  );
  const headClass = cn("flex min-w-0 items-start gap-3", !right ? "@2xl:flex-1" : quick ? "flex-[1_1_9rem]" : "flex-[1_1_12.5rem]");

  return (
    <div className="flex flex-col gap-3 py-3.5">
      <div className={cn("flex gap-x-3 gap-y-2.5", right ? "flex-wrap items-center" : "flex-col @2xl:flex-row @2xl:items-center @2xl:gap-6")}>
        {d.href ? (
          <Link href={d.href} data-press className={cn("row-link", headClass)}>
            {head}
          </Link>
        ) : (
          <div className={headClass}>{head}</div>
        )}
        {right ? <div className="ml-auto flex shrink-0">{right}</div> : (quick?.answer.choices ?? null)}
      </div>
      {entry.duties.length && !dutyOnly ? <DutyLink duties={entry.duties} base={base} /> : null}
      {quick?.answer.error}
      {quick && !replies.valueOf(quick.action) && quick.action.reminderMessage ? <CoachReminder message={quick.action.reminderMessage} /> : null}
      {[...blocks].sort(byUrgency).map((a) => (
        <div key={actionKey(a)} className="@2xl:pl-15">
          {a.type === "COACH_MATCH" ? (
            <CoachMatchBlock action={a} base={base} named={coach !== undefined} strong={strong && !confirming && !coach} />
          ) : a.type === "TRAINING_RESPONSE" || a.type === "COACH_TRAINING_SUMMARY" ? null : (
            <FamilyMatchBlock action={a satisfies FamilyMatchAction} replies={replies} timezone={timezone} strong={strong} />
          )}
        </div>
      ))}
    </div>
  );
}
