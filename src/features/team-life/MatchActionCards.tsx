"use client";

import { CoachReminder } from "./CoachReminder";
import type { ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronRight, Eye, X } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import type { ActionCenterActionDto, ConvocationResponseValue, MatchAvailabilityValue } from "@/lib/api/teamLife";
import { areTablesFilled, isConvocationSettled, type CoachMatchAction } from "./action-status";
import { availabilitySummary, convocationSummary, matchTitle, timeOf } from "./labels";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { AvailabilityButtons, ChoiceButtons } from "./ResponseButtons";
import { TodoPlace, TodoRow, TodoTitle } from "./TodoRow";

export type AvailabilityAction = Extract<ActionCenterActionDto, { type: "MATCH_AVAILABILITY" }>;
export type ConvocationAction = Extract<ActionCenterActionDto, { type: "CONVOCATION_RESPONSE" }>;

const side = (isHome: boolean | null) => (isHome === null ? null : isHome ? "à domicile" : "à l'extérieur");

/** Le coach a relancé les sans réponse (retour du club, 2026-10-10). */
function ReminderBadge() {
  return (
    <StatusBadge size="sm" tone="accent">
      Le coach attend ta réponse
    </StatusBadge>
  );
}

/** « Lina est-elle disponible ? » — Disponible / Indisponible / Incertain·e (ce n'est pas une convocation). */
export function AvailabilityCard({ action, timezone, value, saving, onRespond }: { action: AvailabilityAction; timezone: string; value: MatchAvailabilityValue | null; saving: boolean; onRespond: (v: MatchAvailabilityValue) => void }) {
  return (
    <TodoRow at={action.match.startsAt} timezone={timezone} answers={<AvailabilityButtons value={value} onChange={onRespond} disabled={saving} label={`Disponibilité de ${action.firstName}`} />}>
      <div className="flex flex-col gap-0.5">
        {action.reminded && value === null ? <ReminderBadge /> : null}
        <TodoTitle>{matchTitle(action.match)}</TodoTitle>
        <p className="text-sm text-foreground">{action.firstName} est disponible pour ce match ?</p>
        <TodoPlace place={displayName(action.match.venueName)} details={[side(action.match.isHome)]} />
      </div>
      <CoachReminder message={value === null ? action.reminderMessage : null} />
    </TodoRow>
  );
}

/**
 * Convocation : ce qui a été ENVOYÉ (photo du match, rendez-vous, message du
 * coach), et « Je confirme » / « Je ne peux pas venir » en un clic, sans page
 * intermédiaire. Match annulé / reporté : plus de bouton.
 */
export function ConvocationCard({ action, timezone, value, saving, onRespond }: { action: ConvocationAction; timezone: string; value: ConvocationResponseValue; saving: boolean; onRespond: (v: "CONFIRMED" | "DECLINED") => void }) {
  const c = action.convocation;
  const snap = c.matchSnapshot;
  // Majeur : « Bonjour Anis, » (le message est rendu par l'API) → réponse à la 1re personne.
  const adult = c.message.startsWith(`Bonjour ${action.firstName},`);
  const away = snap.isHome === false;
  const answers = action.matchClosed ? null : (
    <ChoiceButtons
      choices={[
        { value: "CONFIRMED", label: "Je confirme", icon: <Check />, tone: "success", primary: true },
        { value: "DECLINED", label: adult ? "Je ne peux pas venir" : `${action.firstName} ne pourra pas venir`, icon: <X />, tone: "danger" },
      ]}
      value={value === "PENDING" ? null : value}
      onChange={onRespond}
      disabled={saving}
      label={`Convocation de ${action.firstName}`}
    />
  );
  return (
    <TodoRow at={snap.startsAt} timezone={timezone} answers={answers}>
      <div className="flex flex-col gap-0.5">
        {action.reminded && value === "PENDING" && !action.matchClosed ? <ReminderBadge /> : null}
        {action.matchClosed ? (
          <StatusBadge size="sm" tone="danger">
            Match annulé ou indisponible
          </StatusBadge>
        ) : null}
        <TodoTitle>Convocation{adult ? "" : `, ${action.firstName}`}</TodoTitle>
        <p className="text-reflow text-sm text-foreground">{snap.opponent ? `${snap.teamName} ${against(snap.isHome, snap.opponent)}` : snap.teamName}</p>
      </div>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-4 gap-y-2 text-sm">
        <Detail label="Rendez-vous">
          {c.meetingAt ? <span className="type-numeric">{timeOf(c.meetingAt, timezone)}</span> : null}
          {c.meetingPoint ? <span className="block">{c.meetingPoint}</span> : null}
        </Detail>
        {away || (snap.venueName && snap.venueName !== c.meetingPoint) ? (
          <Detail label="Lieu du match">
            {displayName(snap.venueName) || "À confirmer"}
            {snap.venueAddress ? <span className="type-meta block font-normal">{snap.venueAddress}</span> : null}
          </Detail>
        ) : null}
        {c.coachMessage ? <Detail label="Message du coach">« {c.coachMessage} »</Detail> : null}
      </dl>
      <CoachReminder message={value === "PENDING" && !action.matchClosed ? action.reminderMessage : null} />
      <details className="text-[13px]">
        <summary className="w-fit cursor-pointer list-none text-muted underline underline-offset-4 hover:text-foreground [&::-webkit-details-marker]:hidden">Voir le message complet</summary>
        <p className="mt-2 whitespace-pre-line rounded-[var(--radius-sm)] bg-surface-muted p-3 text-sm text-foreground">{c.message}</p>
      </details>
    </TodoRow>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="text-reflow mt-0.5 font-medium text-foreground">{children}</dd>
    </div>
  );
}

const STAGE: Record<CoachMatchAction["stage"], { title: string; cta: string }> = {
  ASK_AVAILABILITY: { title: "Demander les disponibilités", cta: "Demander" },
  PREPARE_CONVOCATION: { title: "Préparer la convocation", cta: "Préparer" },
  CONVOCATION_SENT: { title: "Suivre les confirmations", cta: "Suivre" },
};

function convocationDetail(a: CoachMatchAction): string {
  if (a.stage === "CONVOCATION_SENT") return a.convocationCounts ? convocationSummary(a.convocationCounts) : "Convocation envoyée";
  if (a.stage === "PREPARE_CONVOCATION" && a.availabilityCounts) return availabilitySummary(a.availabilityCounts);
  return "Les disponibilités ne sont pas encore demandées.";
}

function CoachRow({ done, title, detail, cta, href }: { done: boolean; title: string; detail: string; cta: string; href: string }) {
  return (
    <li className="border-t border-border">
      <Link href={href} className="row-link flex min-h-12 items-center gap-3 py-2.5">
        <span aria-hidden className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5", done ? "bg-success text-white" : "border-[1.5px] border-border-strong")}>
          {done ? <Check strokeWidth={3} /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {title}
            {done ? <span className="sr-only"> (fait)</span> : null}
          </span>
          <span className="text-reflow block text-[13px] text-muted">{detail}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-muted">
          {cta} <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 text-subtle" />
        </span>
      </Link>
    </li>
  );
}

/**
 * Coach : UN bloc par match (plan 21), le gymnase une seule fois en titre,
 * puis une ligne par sujet avec son lien : convocation, table de marque (à
 * domicile), maillots.
 */
export function CoachMatchCard({ action: a, timezone, base }: { action: CoachMatchAction; timezone: string; base: string }) {
  const sheet = `${base}/matchs/${a.match.id}#vie-equipe`;
  return (
    <TodoRow at={a.match.startsAt} timezone={timezone}>
      <Link href={`${base}/matchs/${a.match.id}`} className="row-link flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <TodoTitle>{matchTitle(a.match)}</TodoTitle>
          <TodoPlace place={displayName(a.match.venueName)} details={[side(a.match.isHome)]} />
        </div>
        <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
      </Link>
      {a.matchChanged ? (
        <StatusBadge size="sm" tone="warning" className="shrink items-start [&_span:last-child]:whitespace-normal">
          Le match a été modifié depuis l&apos;envoi de la convocation.
        </StatusBadge>
      ) : null}
      {/* Étroit : sous l'heure aussi, pour garder la largeur. */}
      <ul className="-mb-2 -ml-15 @2xl:ml-0">
        <CoachRow done={isConvocationSettled(a)} title={STAGE[a.stage].title} detail={convocationDetail(a)} cta={STAGE[a.stage].cta} href={a.stage === "PREPARE_CONVOCATION" ? `${base}/matchs/${a.match.id}/convocation` : sheet} />
        {a.tables ? <CoachRow done={areTablesFilled(a)} title="Table de marque" detail={a.tables.filled ? `${a.tables.filled} poste${a.tables.filled > 1 ? "s" : ""} rempli${a.tables.filled > 1 ? "s" : ""} sur ${a.tables.total}` : `Aucun poste rempli sur ${a.tables.total}`} cta="Voir" href={`${base}/tables`} /> : null}
        <CoachRow done={a.laundryAssigned} title="Maillots" detail={a.laundryAssigned ? "Lavage attribué" : "Lavage à attribuer"} cta="Choisir" href={sheet} />
      </ul>
    </TodoRow>
  );
}

export type LaundryDutyAction = Extract<ActionCenterActionDto, { type: "LAUNDRY_DUTY" }>;

/** Famille / joueur désigné : « Tu es en charge du lavage des maillots après le match » + « J'ai vu ». */
export function LaundryDutyCard({ action, timezone, seen, saving, onSeen }: { action: LaundryDutyAction; timezone: string; seen: boolean; saving: boolean; onSeen: () => void }) {
  return (
    <TodoRow
      at={action.match.startsAt}
      timezone={timezone}
      answers={
        seen ? null : (
          <Button variant="secondary" icon={<Eye />} loading={saving} onClick={onSeen} className="w-full">
            J&apos;ai vu
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-0.5">
        <TodoTitle>Maillots{action.firstName ? `, ${action.firstName}` : ""}</TodoTitle>
        <p className="text-reflow text-sm text-foreground">Tu es en charge du lavage des maillots après le match.</p>
        <p className="text-reflow text-[13px] text-muted">{matchTitle(action.match)}</p>
      </div>
    </TodoRow>
  );
}
