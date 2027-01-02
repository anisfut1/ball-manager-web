"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { displayName, venueName, venueStreet } from "@/lib/ui/display-name";
import { TABLE_ROLE_LABELS } from "@/features/tables/role-labels";
import type { CoachMatchAction } from "./action-status";
import { CoachReminder } from "./CoachReminder";
import { coachStepHref, type CoachStep, coachSummary } from "./coach-step";
import { matchTitle, shortDateTime, timeOf } from "./labels";
import { isAdultConvocation, ReplyError, SeenButton, useAnswer } from "./use-answer";
import type { Replies } from "./use-replies";

export type AvailabilityAction = Extract<ActionCenterActionDto, { type: "MATCH_AVAILABILITY" }>;
export type ConvocationAction = Extract<ActionCenterActionDto, { type: "CONVOCATION_RESPONSE" }>;
export type LaundryDutyAction = Extract<ActionCenterActionDto, { type: "LAUNDRY_DUTY" }>;
export type FamilyMatchAction = AvailabilityAction | ConvocationAction | LaundryDutyAction;
export type TableDuty = PublicHomeDto["tableDuties"][number];

const WIDE = "@2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-6";
const waitingText = "text-reflow font-semibold leading-snug text-accent-text";

/** Ce que la famille a à faire pour un match : sous sa photo (accueil), dans sa ligne (planning) ou sur sa fiche. */
export function FamilyMatchBlock({ action, replies, timezone, strong, named = false }: { action: FamilyMatchAction; replies: Replies; timezone: string; strong?: boolean; /** Plusieurs personnes dans la même liste (fiche d'un match). */ named?: boolean }) {
  if (action.type === "CONVOCATION_RESPONSE") return <ConvocationBlock action={action} replies={replies} timezone={timezone} strong={strong} />;
  if (action.type === "MATCH_AVAILABILITY") return <AvailabilityBlock action={action} replies={replies} />;
  return <LaundryBlock action={action} replies={replies} named={named} />;
}

/** « Lina est disponible pour ce match ? » : ce n'est pas une convocation. */
function AvailabilityBlock({ action, replies }: { action: AvailabilityAction; replies: Replies }) {
  const answer = useAnswer(action, replies, { subject: matchTitle(action.match) });
  return (
    <div className={`flex flex-col gap-3 ${WIDE}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {answer.said ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-reflow">
              {action.firstName} : {answer.said}
            </p>
            {answer.modify}
          </div>
        ) : (
          <>
            {action.reminded ? <p className={waitingText}>Le coach attend ta réponse</p> : null}
            <p className="text-reflow font-medium text-foreground">{action.firstName} est disponible pour ce match&nbsp;?</p>
            <CoachReminder message={replies.valueOf(action) ? null : action.reminderMessage} />
          </>
        )}
        {answer.error}
      </div>
      {answer.choices}
    </div>
  );
}

/**
 * Convocation : ce qui a été ENVOYÉ (rendez-vous, lieu, message du coach), et la réponse en un geste, sans page
 * intermédiaire. Match annulé ou reporté : plus de bouton.
 */
function ConvocationBlock({ action, replies, timezone, strong }: { action: ConvocationAction; replies: Replies; timezone: string; strong?: boolean }) {
  const answer = useAnswer(action, replies, { subject: `convocation, ${matchTitle(action.match)}`, strong });
  const c = action.convocation;
  const snap = c.matchSnapshot;
  const point = displayName(c.meetingPoint);
  const venue = venueName(snap.venueName);
  const meeting = [c.meetingAt ? timeOf(c.meetingAt, timezone) : null, point || null].filter(Boolean).join(", ");
  const elsewhere = snap.isHome === false || (venue && venue.toLowerCase() !== point.toLowerCase());
  const pending = !answer.said;
  return (
    <div className={`flex flex-col gap-3 ${WIDE}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {action.matchClosed ? (
          <>
            <StatusBadge size="sm" tone="danger">
              Match annulé ou indisponible
            </StatusBadge>
            <p className="text-reflow font-medium text-foreground">Convocation de {action.firstName}</p>
          </>
        ) : pending ? (
          <p className={waitingText}>{isAdultConvocation(action) ? "Tu as une convocation" : `${action.firstName} a une convocation`}, le coach attend ta réponse</p>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-reflow">
              {action.firstName} : {answer.said}
            </p>
            {answer.modify}
          </div>
        )}
        <p className="text-reflow text-foreground">Rendez-vous {meeting || "à confirmer"}</p>
        {elsewhere ? <p className="text-reflow text-sm text-muted">Match : {[venue || "lieu à confirmer", snap.venueAddress ?? venueStreet(snap.venueName)].filter(Boolean).join(", ")}</p> : null}
        {snap.startsAt && action.match.startsAt && snap.startsAt !== action.match.startsAt ? <p className="text-sm font-medium text-warning">Annoncé dans la convocation : {shortDateTime(snap.startsAt, timezone)}</p> : null}
        {c.coachMessage ? <p className="text-reflow text-sm text-muted">«&nbsp;{c.coachMessage}&nbsp;»</p> : null}
        <CoachReminder message={pending && !action.matchClosed ? action.reminderMessage : null} />
        <details className="text-[13px]">
          <summary className="inline-flex min-h-8 w-fit cursor-pointer list-none items-center text-muted underline underline-offset-4 hover:text-foreground [&::-webkit-details-marker]:hidden">Voir le message complet</summary>
          <p className="mt-1 whitespace-pre-line rounded-[var(--radius-sm)] bg-surface-muted p-3 text-sm text-foreground">{c.message}</p>
        </details>
        {answer.error}
      </div>
      {action.matchClosed ? null : answer.choices}
    </div>
  );
}

/** Famille ou joueur qui lave les maillots : « J'ai vu ». */
function LaundryBlock({ action, replies, named }: { action: LaundryDutyAction; replies: Replies; named: boolean }) {
  const seen = replies.seen(action);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-reflow">
          <span className={seen ? "block font-semibold text-foreground" : "block font-semibold text-accent-text"}>Maillots : c&apos;est ton tour</span>
          <span className="block text-sm text-muted">{named ? `${action.firstName}, lavage après le match` : "Lavage après le match"}</span>
        </p>
        <SeenButton seen={seen} busy={replies.busy(action)} onSeen={() => replies.markSeen(action)} />
      </div>
      {replies.failed(action) ? <ReplyError /> : null}
    </div>
  );
}

/** « Tu es marqueur » : le poste de table que la personne tient pour ce match. */
export function dutyText(duties: readonly TableDuty[]): string {
  return `Tu es ${duties.map((d) => TABLE_ROLE_LABELS[d.role].toLowerCase()).join(" et ")}`;
}

export function DutyBlock({ duties, base }: { duties: readonly TableDuty[]; base: string }) {
  return (
    <Link href={`${base}/tables?match=${duties[0]!.matchId}`} className="row-link flex min-h-11 items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="text-reflow block font-semibold text-foreground">{dutyText(duties)}</span>
        <span className="block text-sm text-muted">Table de marque</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}

/** La même chose, sous une ligne du planning. */
export function DutyLink({ duties, base }: { duties: readonly TableDuty[]; base: string }) {
  return (
    <Link href={`${base}/tables?match=${duties[0]!.matchId}`} className="row-link -my-2 inline-flex min-h-11 w-fit items-center gap-1 pl-15 text-sm font-semibold text-foreground">
      <span className="text-reflow">{dutyText(duties)}</span>
      <span className="sr-only">, ouvrir la table de marque</span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}

export const CHANGED_TEXT = "Le match a été modifié depuis l'envoi de la convocation.";

export function CoachStepLink({ step, match, base, strong }: { step: CoachStep; match: CoachMatchAction["match"]; base: string; strong: boolean }) {
  return (
    <Link href={coachStepHref(step, match.id, base)} aria-label={`${step.name}, ${matchTitle(match)}`} className={buttonClasses({ variant: strong ? "primary" : "secondary", className: "px-4 text-[15px]" })}>
      {step.label}
    </Link>
  );
}

/** Coach, sous la photo du prochain match : les chiffres, ce qui manque, et l'action du moment. */
export function CoachMatchBlock({ action, base, named = false, strong = true }: { action: CoachMatchAction; base: string; /** Bouton noir permis : aucun autre dans le bloc ni dans le jour. */ strong?: boolean; /** Deux équipes du club l'une contre l'autre : dire laquelle. */ named?: boolean }) {
  const s = coachSummary(action);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
      <div className="text-reflow min-w-0 flex-[1_1_11rem]">
        <p className="font-semibold text-foreground">
          {named ? `${action.match.team.name} : ` : null}
          {s.lead}
        </p>
        <p className="text-sm text-muted">{[s.answers, s.missing].filter(Boolean).join(". ") || null}</p>
        {action.matchChanged ? <p className="text-sm font-medium text-warning">{CHANGED_TEXT}</p> : null}
      </div>
      {s.step ? <CoachStepLink step={s.step} match={action.match} base={base} strong={strong && s.step.strong} /> : null}
    </div>
  );
}
