"use client";

import { CoachReminder } from "./CoachReminder";
import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, BellRing, Ban, Check, ClipboardList, Eye, MapPin, Megaphone, Shirt, Trophy, X } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import type { ActionCenterActionDto, ConvocationResponseValue, MatchAvailabilityValue, TeamLifeMatchDto } from "@/lib/api/teamLife";
import { areTablesFilled, isConvocationSettled, type CoachMatchAction } from "./action-status";
import { availabilitySummary, convocationSummary, matchTitle, shortDateTime, timeOf } from "./labels";
import { AvailabilityButtons, ChoiceButtons } from "./ResponseButtons";

export type AvailabilityAction = Extract<ActionCenterActionDto, { type: "MATCH_AVAILABILITY" }>;
export type ConvocationAction = Extract<ActionCenterActionDto, { type: "CONVOCATION_RESPONSE" }>;

function MatchLine({ match, timezone }: { match: TeamLifeMatchDto; timezone: string }) {
  return (
    <p className="type-meta mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="type-numeric">{shortDateTime(match.startsAt, timezone)}</span>
      <span>{match.isHome === false ? "Extérieur" : match.isHome ? "Domicile" : null}</span>
      {match.venueName ? (
        <span className="inline-flex min-w-0 items-center gap-1 [&_svg]:size-3.5">
          <MapPin aria-hidden />
          <span className="truncate">{match.venueName}</span>
        </span>
      ) : null}
    </p>
  );
}

function Icon({ tone, children }: { tone: "accent" | "info" | "warning"; children: React.ReactNode }) {
  const cls = tone === "accent" ? "bg-accent-soft text-accent-text" : tone === "info" ? "bg-info-soft text-info" : "bg-warning-soft text-warning";
  return (
    <span aria-hidden className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] [&_svg]:size-5 ${cls}`}>
      {children}
    </span>
  );
}

/** « Lina est-elle disponible ? » — Disponible / Indisponible / Incertain·e (ce n'est pas une convocation). */
/** Le coach a relancé les sans réponse (retour du club, 2026-10-10). */
function ReminderBadge() {
  return (
    <StatusBadge size="sm" tone="warning" icon={<BellRing />} className="my-1">
      Le coach attend ta réponse
    </StatusBadge>
  );
}

export function AvailabilityCard({ action, timezone, value, saving, onRespond, compact }: { action: AvailabilityAction; timezone: string; value: MatchAvailabilityValue | null; saving: boolean; onRespond: (v: MatchAvailabilityValue) => void; compact?: boolean }) {
  const Wrapper = compact ? "div" : Card;
  return (
    <Wrapper className="flex flex-col gap-3.5">
      <div className="flex items-start gap-3">
        <Icon tone="accent">
          <Trophy />
        </Icon>
        <div className="min-w-0 flex-1">
          <p className="type-eyebrow">Match · disponibilité</p>
          {action.reminded && value === null ? <ReminderBadge /> : null}
          <p className="text-reflow text-base font-medium leading-snug text-foreground">{matchTitle(action.match)}</p>
          <MatchLine match={action.match} timezone={timezone} />
          <p className="mt-2 text-sm font-medium text-foreground">{action.firstName} est disponible pour ce match ?</p>
        </div>
      </div>
      <CoachReminder message={value === null ? action.reminderMessage : null} />
      <AvailabilityButtons value={value} onChange={onRespond} disabled={saving} label={`Disponibilité de ${action.firstName}`} />
    </Wrapper>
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
  return (
    <Card className="flex flex-col gap-3.5 border-accent-border">
      <div className="flex items-start gap-3">
        <Icon tone="accent">
          <Megaphone />
        </Icon>
        <div className="min-w-0 flex-1">
          <p className="type-eyebrow text-accent-text">Convocation{adult ? "" : ` · ${action.firstName}`}</p>
          {action.reminded && value === "PENDING" && !action.matchClosed ? <ReminderBadge /> : null}
          <p className="text-reflow text-base font-medium leading-snug text-foreground">{snap.opponent ? `${snap.teamName} contre ${snap.opponent}` : snap.teamName}</p>
          <p className="type-meta type-numeric mt-0.5">{shortDateTime(snap.startsAt, timezone)}</p>
        </div>
        {action.matchClosed ? (
          <StatusBadge size="sm" tone="danger" icon={<Ban />}>
            Match annulé ou indisponible
          </StatusBadge>
        ) : null}
      </div>

      <dl className="grid gap-3 rounded-[var(--radius-md)] bg-surface-muted p-3.5 text-sm sm:grid-cols-2">
        <div>
          <dt className="type-meta">Rendez-vous</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {c.meetingAt ? <span className="type-numeric">{timeOf(c.meetingAt, timezone)}</span> : null}
            {c.meetingPoint ? <span className="block">{c.meetingPoint}</span> : null}
          </dd>
        </div>
        {away || (snap.venueName && snap.venueName !== c.meetingPoint) ? (
          <div>
            <dt className="type-meta">Lieu du match</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {snap.venueName ?? "À confirmer"}
              {snap.venueAddress ? <span className="type-meta block font-normal">{snap.venueAddress}</span> : null}
            </dd>
          </div>
        ) : null}
        {c.coachMessage ? (
          <div className="sm:col-span-2">
            <dt className="type-meta">Message du coach</dt>
            <dd className="mt-0.5 text-foreground">« {c.coachMessage} »</dd>
          </div>
        ) : null}
      </dl>

      <CoachReminder message={value === "PENDING" && !action.matchClosed ? action.reminderMessage : null} />

      {action.matchClosed ? null : (
        <ChoiceButtons
          choices={[
            { value: "CONFIRMED", label: "Je confirme", icon: <Check />, tone: "success" },
            { value: "DECLINED", label: adult ? "Je ne peux pas venir" : `${action.firstName} ne pourra pas venir`, icon: <X />, tone: "danger" },
          ]}
          value={value === "PENDING" ? null : value}
          onChange={onRespond}
          disabled={saving}
          label={`Convocation de ${action.firstName}`}
        />
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted hover:text-foreground">Voir le message complet</summary>
        <p className="mt-2 whitespace-pre-line rounded-[var(--radius-md)] border border-border p-3 text-foreground">{c.message}</p>
      </details>
    </Card>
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

function CoachRow({ done, icon, title, detail, cta, href }: { done: boolean; icon: ReactNode; title: string; detail: string; cta: string; href: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40">
        <span aria-hidden className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-4", done ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>
          {done ? <Check /> : icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {title}
            {done ? <span className="sr-only"> (fait)</span> : null}
          </span>
          <span className="block text-[13px] text-muted">{detail}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-accent-text [&_svg]:size-4">
          {cta} <ArrowRight aria-hidden />
        </span>
      </Link>
    </li>
  );
}

/**
 * Coach : UNE carte par match (plan 21), le gymnase une seule fois en titre,
 * puis une ligne par sujet avec son lien : convocation, table de marque (à
 * domicile), maillots.
 */
export function CoachMatchCard({ action: a, timezone, base }: { action: CoachMatchAction; timezone: string; base: string }) {
  const sheet = `${base}/matchs/${a.match.id}#vie-equipe`;
  return (
    <Card padded={false} className="overflow-hidden">
      <Link href={`${base}/matchs/${a.match.id}`} className="block px-4 pb-3 pt-4 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40">
        <p className="text-reflow text-base font-medium leading-snug text-foreground">{matchTitle(a.match)}</p>
        <MatchLine match={a.match} timezone={timezone} />
        {a.matchChanged ? (
          <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-warning [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
            <AlertTriangle aria-hidden /> Le match a été modifié depuis l&apos;envoi de la convocation.
          </p>
        ) : null}
      </Link>
      <ul className="divide-y divide-border border-t border-border">
        <CoachRow done={isConvocationSettled(a)} icon={<Megaphone />} title={STAGE[a.stage].title} detail={convocationDetail(a)} cta={STAGE[a.stage].cta} href={sheet} />
        {a.tables ? <CoachRow done={areTablesFilled(a)} icon={<ClipboardList />} title="Table de marque" detail={`${a.tables.filled}/${a.tables.total} postes définis`} cta="Voir les tables" href={`${base}/tables`} /> : null}
        <CoachRow done={a.laundryAssigned} icon={<Shirt />} title="Maillots" detail={a.laundryAssigned ? "Lavage attribué" : "Lavage à attribuer"} cta="Choisir" href={sheet} />
      </ul>
    </Card>
  );
}

export type LaundryDutyAction = Extract<ActionCenterActionDto, { type: "LAUNDRY_DUTY" }>;

/** Famille / joueur désigné : « Vous êtes en charge du lavage des maillots après le match » + « J'ai vu ». */
export function LaundryDutyCard({ action, timezone, seen, saving, onSeen }: { action: LaundryDutyAction; timezone: string; seen: boolean; saving: boolean; onSeen: () => void }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Icon tone="accent">
          <Shirt />
        </Icon>
        <div className="min-w-0 flex-1">
          <p className="type-eyebrow">Maillots{action.firstName ? ` · ${action.firstName}` : ""}</p>
          <p className="text-reflow text-base font-medium leading-snug text-foreground">{matchTitle(action.match)}</p>
          <p className="type-meta type-numeric mt-0.5">{shortDateTime(action.match.startsAt, timezone)}</p>
          <p className="mt-2 text-sm font-medium text-foreground">Vous êtes en charge du lavage des maillots après le match.</p>
        </div>
      </div>
      {seen ? null : (
        <Button variant="secondary" icon={<Eye />} loading={saving} onClick={onSeen} className="sm:self-start">
          J&apos;ai vu
        </Button>
      )}
    </Card>
  );
}
