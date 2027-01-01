"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarSearch, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { BackButton } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { StepBars, StepFoot } from "@/components/ui/Steps";
import { cn } from "@/components/ui/cn";
import { displayName } from "@/lib/ui/display-name";
import { useLeaveGuard } from "@/lib/ui/use-leave-guard";
import { useSteps } from "@/lib/ui/use-steps";
import { derogationClient, type DerogationSource } from "./client";
import { ApiError } from "@/lib/api/client";
import type { DerogationContextDto } from "@/lib/api/derogationRequests";
import { formatDayLong, formatDayLongCapitalized, formatTime, localDateKey, requestTitle, upcomingWeekendDays } from "./labels";
import { MatchLine } from "./parts";
import { AWAY_NOTICE, DateChooser, PENDING_WARNING, SlotChooser } from "./SlotPicker";
import type { SlotSelection } from "./VenuePlanning";
import { useSay } from "@/lib/ui/tone";

export const NO_COORDINATOR_MESSAGE = "Aucun coordinateur n'est actuellement configuré pour recevoir les demandes de dérogation.";

const TITLES = { 1: "Quel match ?", 2: "Quel créneau ?", 3: "Tout est bon ?" } as const;
type Step = keyof typeof TITLES;

/** Jour ouvert d'abord : celui du match s'il tombe un des week-ends proposés, sinon le premier. */
function firstDay(matchDatetime: string | null, timezone: string): string | null {
  const days = upcomingWeekendDays(new Date(), timezone, 6);
  const own = matchDatetime ? localDateKey(new Date(matchDatetime), timezone) : null;
  return (days.find((d) => d.date === own) ?? days[0])?.date ?? null;
}

/**
 * Demande de dérogation interne (coach → coordinateur) : le match, le créneau,
 * puis l'envoi. Trois étapes sur téléphone ; créneau et envoi côte à côte sur ordinateur. Rien ici ne touche FFBB/FBI : l'envoi crée
 * seulement une demande interne que le coordinateur traitera lui-même.
 */
export function RequestWizard({ source, basePath, context, initialMatchId }: { source: DerogationSource; basePath: string; context: DerogationContextDto; initialMatchId: string | null }) {
  const say = useSay();
  const router = useRouter();
  const base = basePath;
  const initial = context.eligibleMatches.find((m) => m.id === initialMatchId && !m.activeRequestId) ?? null;
  const [matchId, setMatchId] = useState<string | null>(initial?.id ?? null);
  const [date, setDate] = useState<string | null>(() => firstDay(initial?.matchDatetime ?? null, context.timezone));
  const [slot, setSlot] = useState<SlotSelection | null>(null);
  const [comment, setComment] = useState("");
  const [requesterName, setRequesterName] = useState(context.requesterDisplayName);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<{ message: string; requestId?: string } | null>(null);
  /** Créneau pris entre-temps : la liste repart de zéro. */
  const [planning, setPlanning] = useState(0);
  const [confirm, confirmDialog] = useConfirm();

  const match = useMemo(() => context.eligibleMatches.find((m) => m.id === matchId) ?? null, [context.eligibleMatches, matchId]);
  const tz = context.timezone;
  const askName = context.requesterNameSource === "EMAIL";

  const title = useRef<HTMLHeadingElement>(null);
  const steps = useSteps(3, !match ? 1 : slot ? 3 : 2, title, initial ? 2 : 1);
  const step = steps.step as Step;
  const go = (next: Step) => {
    setError(null);
    steps.go(next);
  };
  useLeaveGuard(!sent && (slot !== null || comment.trim() !== ""), () => confirm({ title: "Quitter sans envoyer ?", description: say("Le créneau choisi et ton message seront perdus.", "Le créneau choisi et votre message seront perdus."), confirmLabel: "Quitter", cancelLabel: "Continuer la demande" }));

  async function send() {
    if (!match || !slot || sending) return;
    setSending(true);
    setError(null);
    try {
      const created = await derogationClient(source).create({
        matchId: match.id,
        requestedStartAt: slot.startAt,
        requestedVenueId: slot.venueId,
        comment: comment.trim() || null,
        requesterDisplayName: askName ? requesterName.trim() || null : null,
      });
      setSent(true);
      // `replace` : le retour ne ramène pas à une demande déjà envoyée.
      await steps.rewind();
      router.replace(`${base}/${created.id}?sent=1`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "DEROGATION_SLOT_CONFLICT") {
        // Le créneau a été pris entre-temps : retour au planning, rafraîchi.
        setSlot(null);
        setPlanning((n) => n + 1);
        setError({ message: err.message });
      } else if (err instanceof ApiError && err.code === "DEROGATION_REQUEST_ALREADY_ACTIVE") {
        setError({ message: err.message, requestId: typeof err.details?.requestId === "string" ? err.details.requestId : undefined });
      } else {
        setError({ message: err instanceof ApiError ? err.message : "La demande n'est pas partie. À réessayer dans quelques minutes." });
      }
      setSending(false);
    }
  }

  if (!context.canCreate) {
    return (
      <div className="flex flex-col gap-6">
        <BackButton href={base} label="Dérogations" />
      <EmptyState
        icon={<CalendarSearch />}
        title={say("Aucune équipe à ta charge", "Aucune équipe à votre charge")}
        description={`Seul un coach peut demander une dérogation pour les matchs de ses équipes. ${say("Demande à l'administrateur du club de t'attribuer le rôle Coach.", "Demandez à l'administrateur du club de vous attribuer le rôle Coach.")}`}
      />
      </div>
    );
  }

  const noCoordinator = !context.coordinatorsConfigured;
  const chosen = slot ? `${formatDayLongCapitalized(slot.startAt, tz)}, ${slot.localStart}` : null;
  const place = slot ? (slot.venueName ? displayName(slot.venueName) : "À l'extérieur, à confirmer avec le club adverse") : null;

  const errorNotice = error ? (
        <Notice
          tone="danger"
          live
          action={
            error.requestId ? (
              <Link href={`${base}/${error.requestId}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline-offset-2 hover:underline">
                Voir la demande
              </Link>
            ) : undefined
          }
        >
          {error.message}
        </Notice>
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {step > 1 ? (
          <button type="button" onClick={steps.back} className={cn(BACK, step === 3 && "lg:hidden")}>
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
            {TITLES[(step - 1) as Step]}
          </button>
        ) : (
          <BackButton href={base} label="Dérogations" />
        )}
        {/* Ordinateur : créneau et envoi sont sur la même page, le retour ramène au match. */}
        {step === 3 ? (
          <button type="button" onClick={() => go(1)} className={cn(BACK, "max-lg:hidden")}>
            <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
            {TITLES[1]}
          </button>
        ) : null}
        <StepBars step={step} className="lg:hidden" />
        <h1 ref={title} tabIndex={-1} className="type-title scroll-mt-24 text-foreground outline-none">
          <span className={step === 3 ? "lg:hidden" : undefined}>{TITLES[step]}</span>
          {step === 3 ? <span className="max-lg:hidden">{TITLES[2]}</span> : null}
        </h1>
        <p className="text-reflow text-[17px] leading-snug text-muted">{match && step > 1 ? `${requestTitle(match)}${match.venueName ? `, ${displayName(match.venueName)}` : ""}, au lieu du ${match.matchDatetime ? `${formatDayLong(match.matchDatetime, tz)} à ${formatTime(match.matchDatetime, tz)}` : "créneau à confirmer"}` : say("Celui que tu veux déplacer", "Celui à déplacer")}</p>
      </div>

      {noCoordinator ? <Notice tone="warning">{NO_COORDINATOR_MESSAGE} {say("Tu pourras préparer ta demande", "Vous pourrez préparer votre demande")}, mais pas l&apos;envoyer tant qu&apos;un coordinateur n&apos;est pas désigné par l&apos;administrateur.</Notice> : null}

      {/* Créneau pris entre-temps : on est revenu à la liste. */}
      {error && !slot ? errorNotice : null}

      {step === 1 ? (
        context.eligibleMatches.length === 0 ? (
          <EmptyState compact icon={<CalendarSearch />} title="Aucun match à venir" description={say("Aucun match à venir n'est programmé pour tes équipes", "Aucun match à venir n'est programmé pour ces équipes")} />
        ) : (
          <ul className="surface-card divide-y divide-border px-5">
            {context.eligibleMatches.map((m) => (
              <li key={m.id}>
                {m.activeRequestId ? (
                  <Link href={`${base}/${m.activeRequestId}`} className="row-link flex min-h-16 items-center gap-3 py-3.5">
                    <MatchLine match={m} timezone={tz} />
                    <StatusBadge size="sm">Déjà demandé</StatusBadge>
                    <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (m.id !== matchId) {
                        setSlot(null);
                        setDate(firstDay(m.matchDatetime, tz));
                      }
                      setMatchId(m.id);
                      go(2);
                    }}
                    className="row-link flex min-h-16 w-full items-center gap-3 py-3.5 text-left"
                  >
                    <MatchLine match={m} timezone={tz} />
                    <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      ) : null}

      {step > 1 && match ? (
        <fieldset disabled={sending} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
          <section aria-label={TITLES[2]} className={cn("flex min-w-0 flex-col gap-4", step === 3 && "max-lg:hidden")}>
            <DateChooser
              timezone={tz}
              value={date}
              onChange={(d) => {
                if (d !== date) setSlot(null);
                setDate(d);
              }}
            />
            {date ? <SlotChooser key={`${match.id}-${planning}`} source={source} matchId={match.id} date={date} timezone={tz} venues={context.venues} value={slot} onChange={setSlot} /> : null}
            <StepFoot note={chosen ? `${chosen}, ${place}` : say("Choisis un créneau", "Choisissez un créneau")}>
              <Button variant="primary" size="lg" disabled={!slot} onClick={() => go(3)}>
                Continuer
              </Button>
            </StepFoot>
          </section>

          <section aria-label="Envoi" className={cn("flex min-w-0 flex-col gap-4 lg:sticky lg:top-24", step === 2 && "max-lg:hidden")}>
            <div className="surface-card flex flex-col gap-5 p-5">
              <div className="text-reflow">
                <p className="text-sm text-muted">Nouveau créneau</p>
                {slot ? (
                  <>
                    <p className="mt-1 text-[21px] font-semibold leading-tight tracking-[-0.03em] text-foreground">{chosen}</p>
                    <p className="mt-1 text-[15px] text-muted">
                      {place}, jusqu&apos;à {slot.localEnd}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[15px] text-muted">{say("Choisis une heure dans la liste", "Choisissez une heure dans la liste")}</p>
                )}
              </div>
              {/* Ordinateur : déjà dit à côté de la liste. */}
              {match.isHome === false ? (
                <div className="lg:hidden">
                  <Notice tone="info">{AWAY_NOTICE}</Notice>
                </div>
              ) : null}
              {slot?.warnings.length ? (
                <div className="lg:hidden">
                  <Notice tone="warning">{PENDING_WARNING}</Notice>
                </div>
              ) : null}
              {askName ? (
                <Field label={say("Ton prénom", "Votre prénom")} required hint="Le coordinateur verra qui fait la demande">
                  {(props) => <Input {...props} variant="soft" value={requesterName} maxLength={80} onChange={(e) => setRequesterName(e.target.value)} autoComplete="given-name" />}
                </Field>
              ) : null}
              <Field label="Message au coordinateur" optional>
                {(props) => <Textarea {...props} variant="soft" rows={3} maxLength={3000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="L'adversaire est d'accord" />}
              </Field>
            </div>
            <p className="text-reflow px-1 text-sm text-muted">{askName ? "" : `Demande faite par ${context.requesterDisplayName}. `}Le coordinateur du club s&apos;occupe ensuite des démarches officielles. Le calendrier ne change pas tout seul.</p>
            {slot ? errorNotice : null}
            <StepFoot always>
              <Button variant="primary" size="lg" loading={sending} disabled={!slot || noCoordinator || (askName && !requesterName.trim())} onClick={() => void send()}>
                {sending ? "Envoi…" : "Envoyer la demande"}
              </Button>
            </StepFoot>
          </section>
        </fieldset>
      ) : null}
      {confirmDialog}
    </div>
  );
}

const BACK = "-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 px-2 text-[15px] font-medium text-muted hover:text-foreground";
