"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck2, CheckCircle2, ChevronDown, ChevronRight, Hand, SendHorizontal, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Field, FormMessage, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";
import { displayName } from "@/lib/ui/display-name";
import { cn } from "@/components/ui/cn";
import { useLeaveGuard } from "@/lib/ui/use-leave-guard";
import { derogationClient, type DerogationSource } from "./client";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueDto, DerogationAction, DerogationMessageDto, DerogationRequestDetailDto } from "@/lib/api/derogationRequests";
import { ACTION_LABELS, awaitsMe, formatDay, formatDayLongCapitalized, formatShortDateTime, formatTime, isActive, localDateKey, requestTitle } from "./labels";
import { CreateDerogationAction, type FormState as OfficialFormState } from "@/features/derogations/CreateDerogationAction";
import { RequestStatusBadge } from "./parts";
import { AWAY_NOTICE, DateChooser, SlotChooser } from "./SlotPicker";
import type { SlotSelection } from "./VenuePlanning";
import { useSay } from "@/lib/ui/tone";

/**
 * Conversation d'une demande (coach ↔ coordinateur). Les messages sont
 * immuables ; les événements SYSTEM (envoi, prise en charge, nouveau
 * créneau…) s'affichent comme des lignes discrètes. Aucune action ici ne
 * modifie FFBB/FBI ni la date officielle du match.
 */
export function RequestThread({ source, initial, timezone, venues, manager, justSent }: { source: DerogationSource; initial: DerogationRequestDetailDto; timezone: string; venues: ClubVenueDto[]; /** Coordinateur ou admin : l'état se lit de son côté. */ manager: boolean; justSent: boolean }) {
  const say = useSay();
  const router = useRouter();
  const [request, setRequest] = useState(initial);
  const [toast, setToast] = useState<string | null>(justSent ? "Demande envoyée au coordinateur" : null);
  const [busy, setBusy] = useState<DerogationAction | "message" | null>(null);
  /** L'échec s'écrit à l'endroit de l'action (REGLES_UI.md §4). */
  const [error, setError] = useState<{ at: DerogationAction | "message"; text: string } | null>(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [proposeOpen, setProposeOpen] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    // `?sent=1` ne doit pas réafficher le toast au rechargement.
    if (justSent) router.replace(window.location.pathname, { scroll: false });
  }, [justSent, router]);

  function applied(next: DerogationRequestDetailDto, message: string) {
    setRequest(next);
    setToast(message);
    setError(null);
    router.refresh();
  }

  async function act(action: DerogationAction, message?: string) {
    if (action === "CANCEL") {
      const ok = await confirm({ title: "Annuler la demande ?", description: request.createdByMe || !manager ? say("Le coordinateur verra que la demande est annulée. Tu pourras en refaire une ensuite.", "Le coordinateur verra que la demande est annulée. Vous pourrez en refaire une ensuite.") : `${request.requesterDisplayName} verra que la demande est annulée, et pourra en refaire une.`, confirmLabel: "Annuler la demande", cancelLabel: "Retour", destructive: true });
      if (!ok) return;
    }
    if (action === "COMPLETE") {
      const ok = await confirm({ title: "Marquer comme traitée ?", description: "La demande passe dans les archives. Le calendrier officiel se met à jour par la FFBB.", confirmLabel: "Marquer comme traitée" });
      if (!ok) return;
    }
    setBusy(action);
    setError(null);
    try {
      const next = await derogationClient(source).action(request.id, action, message ?? null);
      const toasts: Record<DerogationAction, string> = {
        TAKE_IN_CHARGE: say("Tu t'occupes de cette demande", "Vous vous occupez de cette demande"),
        REQUEST_CHANGE: "Le coach est invité à proposer un autre créneau",
        COMPLETE: "Demande marquée comme traitée",
        CANCEL: "Demande annulée",
      };
      applied(next, toasts[action]);
      setChangeOpen(false);
    } catch (err) {
      setError({ at: action, text: err instanceof ApiError ? err.message : "L'action n'a pas abouti. À réessayer dans un instant." });
      // Quelqu'un a déjà agi : on relit, pour ne pas laisser des boutons qui ne marchent plus.
      if (err instanceof ApiError && err.status === 409) void derogationClient(source).get(request.id).then(setRequest, () => undefined);
    } finally {
      setBusy(null);
    }
  }

  const actions = request.permissions.actions;
  const managerActions = actions.filter((a) => a !== "CANCEL");
  const active = isActive(request.status);
  const proposals = request.proposals;
  const previous = proposals.slice(0, -1).reverse();

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast message={toast} /> : null}
      {confirmDialog}

      <header className="flex flex-col gap-3">
        <h1 className="type-title text-foreground">{request.match.opponentName ? requestTitle(request.match) : `${requestTitle(request.match)}, adversaire à confirmer`}</h1>
        <RequestStatusBadge request={request} manager={manager} />
      </header>

      <div className="surface-card flex flex-col gap-4 p-5">
        <dl className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <Slot label={request.officialSchedule.changedSinceRequest ? "Au départ" : "Aujourd'hui"} iso={request.originalScheduledAt} place={request.match.venueName} timezone={timezone} struck />
          <ChevronRight aria-hidden className="size-[18px] text-muted" />
          <Slot label="Demandé" iso={request.requestedStartAt} place={request.requestedVenue?.name ?? null} timezone={timezone} />
        </dl>
        <p className="text-reflow border-t border-border pt-3.5 text-sm text-muted">
          {request.requestedVenue ? "" : "À l'extérieur, à confirmer avec le club adverse. "}Fin prévue à {formatTime(request.requestedEndAt, timezone)}. Demandée par {request.requesterDisplayName} le {formatDay(request.createdAt, timezone)}
        </p>

        <OfficialSchedule request={request} timezone={timezone} />
        {request.match.isHome === false && active ? <p className="text-sm text-muted">{AWAY_NOTICE}</p> : null}

        {previous.length > 0 ? (
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-medium text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
              {previous.length > 1 ? `Les ${previous.length} créneaux proposés avant` : "Le créneau proposé avant"}
              <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-border">
              {previous.map((p) => (
                <li key={p.id} className="text-reflow py-2.5 text-sm text-muted">
                  <s>
                    {formatShortDateTime(p.requestedStartAt, timezone)}, {p.venue ? displayName(p.venue.name) : "à l'extérieur"}
                  </s>
                  , par {p.proposedByDisplayName}
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {managerActions.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center">
            {managerActions.includes("TAKE_IN_CHARGE") ? (
              <Button variant="primary" icon={<Hand />} loading={busy === "TAKE_IN_CHARGE"} onClick={() => act("TAKE_IN_CHARGE")}>
                {ACTION_LABELS.TAKE_IN_CHARGE}
              </Button>
            ) : null}
            {managerActions.includes("COMPLETE") ? (
              <Button variant={managerActions.includes("TAKE_IN_CHARGE") ? "secondary" : "primary"} icon={<CheckCircle2 />} loading={busy === "COMPLETE"} onClick={() => act("COMPLETE")}>
                {ACTION_LABELS.COMPLETE}
              </Button>
            ) : null}
            {managerActions.includes("REQUEST_CHANGE") ? (
              <Button variant="secondary" icon={<XCircle />} onClick={() => setChangeOpen(true)}>
                {ACTION_LABELS.REQUEST_CHANGE}
              </Button>
            ) : null}
          </div>
        ) : null}
        {request.permissions.canSubmitOfficial ? (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <p className="type-meta">
              Demande officielle : {say("envoie", "envoyez")} la dérogation à la FFBB (FBI) avec la nouvelle date et l&apos;horaire déjà remplis. Puis « Marquer comme traitée ».
            </p>
            <CreateDerogationAction
              // Nouveau créneau pendant que le formulaire est ouvert : il repart de zéro, jamais avec l'ancien.
              key={`${request.requestedStartAt}|${request.requestedVenue?.id ?? ""}`}
              title={requestTitle(request.match)}
              clubId={source.kind === "club" ? source.clubId : ""}
              matchId={request.match.id}
              openLabel="Faire la demande officielle (FBI)"
              initial={officialPrefill(request, timezone)}
              venues={venues}
              submit={async (body) => {
                const result = await derogationClient(source).official(request.id, body);
                setRequest(result.request);
                if (result.outcome === "success") setToast("Demande officielle envoyée à la FFBB");
                return { outcome: result.outcome, message: result.message };
              }}
            />
          </div>
        ) : null}
        {managerActions.includes("COMPLETE") ? (
          <p className="type-meta">« Marquer comme traitée » indique seulement que les démarches sont faites : le calendrier officiel change avec la mise à jour de la FFBB.</p>
        ) : null}
      </div>

      {request.permissions.canPropose ? (
        <Button variant={request.status === "NEEDS_CHANGE" && awaitsMe(request, manager) ? "primary" : "secondary"} size="lg" className="sm:self-start" onClick={() => setProposeOpen(true)}>
          Proposer un autre créneau
        </Button>
      ) : null}

      {error?.at === "TAKE_IN_CHARGE" || error?.at === "COMPLETE" ? <FormMessage tone="danger">{error.text}</FormMessage> : null}

      <Timeline messages={request.messages} timezone={timezone} />

      {request.permissions.canMessage ? (
        <Composer
          busy={busy === "message"}
          onSend={async (body) => {
            setBusy("message");
            setError(null);
            try {
              const next = await derogationClient(source).message(request.id, body);
              setRequest(next);
              router.refresh();
              return true;
            } catch (err) {
              setError({ at: "message", text: err instanceof ApiError ? err.message : "Message non envoyé. À réessayer." });
              return false;
            } finally {
              setBusy(null);
            }
          }}
        />
      ) : (
        <p className="text-center text-sm text-muted">{active ? say("Tu peux lire cette conversation, sans y répondre.", "Vous pouvez lire cette conversation, sans y répondre.") : "Conversation close."}</p>
      )}

      {error?.at === "message" ? <FormMessage tone="danger">{error.text}</FormMessage> : null}
      {actions.includes("CANCEL") ? (
        <Button variant="danger-ghost" className="self-center" loading={busy === "CANCEL"} onClick={() => void act("CANCEL")}>
          {ACTION_LABELS.CANCEL}
        </Button>
      ) : null}

      {error?.at === "CANCEL" ? <FormMessage tone="danger">{error.text}</FormMessage> : null}

      <RequestChangeSheet open={changeOpen} onClose={() => setChangeOpen(false)} busy={busy === "REQUEST_CHANGE"} error={error?.at === "REQUEST_CHANGE" ? error.text : null} onSubmit={(message) => act("REQUEST_CHANGE", message)} />
      {request.permissions.canPropose ? (
        <ProposeSheet
          open={proposeOpen}
          onClose={() => setProposeOpen(false)}
          source={source}
          request={request}
          timezone={timezone}
          venues={venues}
          onProposed={(next) => {
            setProposeOpen(false);
            applied(next, "Nouveau créneau envoyé au coordinateur");
          }}
        />
      ) : null}
    </div>
  );
}

function Slot({ label, iso, place, timezone, struck }: { label: string; iso: string | null; place: string | null; timezone: string; struck?: boolean }) {
  return (
    <div className="text-reflow min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cn("type-numeric text-[17px] font-semibold leading-snug tracking-[-0.025em]", struck ? "text-muted line-through" : "text-foreground")}>
        {iso ? (
          <>
            {formatDayLongCapitalized(iso, timezone)}
            <br />
            {formatTime(iso, timezone)}
          </>
        ) : (
          "Date à confirmer"
        )}
      </dd>
      {place ? <dd className="text-sm text-muted">{displayName(place)}</dd> : null}
    </div>
  );
}

function OfficialSchedule({ request, timezone }: { request: DerogationRequestDetailDto; timezone: string }) {
  const o = request.officialSchedule;
  if (!o.changedSinceRequest) return null;
  return (
    <Notice
      tone={o.matchesCurrentProposal ? "success" : "info"}
      icon={<CalendarCheck2 />}
      action={o.matchesCurrentProposal ? <StatusBadge tone="success">Calendrier mis à jour</StatusBadge> : undefined}
    >
      Le calendrier FFBB indique désormais : <strong className="type-numeric">{formatShortDateTime(o.currentScheduledAt, timezone)}</strong>.
    </Notice>
  );
}

function Timeline({ messages, timezone }: { messages: DerogationMessageDto[]; timezone: string }) {
  const say = useSay();
  const endRef = useRef<HTMLLIElement>(null);
  const count = messages.length;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [count]);

  return (
    <section aria-labelledby="thread-title" className="pt-2">
      <h2 id="thread-title" className="sr-only">
        Conversation
      </h2>
      <ol className="flex flex-col gap-4">
        {messages.map((m) =>
          m.type === "SYSTEM" ? (
            <li key={m.id} className="text-reflow px-6 text-center text-[13px] leading-snug text-muted">
              {m.body}
              <time dateTime={m.createdAt} className="type-numeric block text-xs text-subtle">
                {formatShortDateTime(m.createdAt, timezone)}
              </time>
            </li>
          ) : (
            <li key={m.id} className={cn("flex max-w-[86%] flex-col gap-1.5 sm:max-w-[70%]", m.isMine ? "items-end self-end" : "items-start self-start")}>
              <p className="px-1.5 text-[13px] text-muted">
                {m.isMine ? <span className="sr-only">{say("Toi", "Vous")}, </span> : `${[m.authorDisplayName, m.authorRoleLabel?.toLowerCase()].filter(Boolean).join(", ")}, `}
                <time dateTime={m.createdAt} className="type-numeric">
                  {formatShortDateTime(m.createdAt, timezone)}
                </time>
              </p>
              <p className={cn("text-reflow whitespace-pre-wrap rounded-[24px] px-4 py-3 text-base leading-snug", m.isMine ? "bg-foreground text-surface-raised" : "bg-surface-raised text-foreground")}>{m.body}</p>
            </li>
          ),
        )}
        <li ref={endRef} aria-hidden />
      </ol>
    </section>
  );
}

function Composer({ busy, onSend }: { busy: boolean; onSend: (body: string) => Promise<boolean> }) {
  const say = useSay();
  const [text, setText] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  useLeaveGuard(text.trim() !== "", () => confirm({ title: "Quitter sans envoyer ?", description: say("Ton message sera perdu.", "Votre message sera perdu."), confirmLabel: "Quitter", cancelLabel: "Continuer à écrire" }));
  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    if (await onSend(body)) setText("");
  }
  return (
    <form
      onSubmit={submit}
      className="surface-glass surface-floating sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 flex items-end gap-2 rounded-[30px] p-1.5 lg:bottom-4"
    >
      <label className="sr-only" htmlFor="derogation-composer">
        Écrire un message
      </label>
      <textarea
        id="derogation-composer"
        rows={1}
        maxLength={3000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
        }}
        placeholder={say("Ton message", "Votre message")}
        className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none bg-transparent px-4 py-2.5 text-base leading-snug text-foreground outline-none placeholder:text-muted"
      />
      <IconButton label="Envoyer le message" type="submit" variant="primary" disabled={!text.trim() || busy}>
        <SendHorizontal />
      </IconButton>
      {confirmDialog}
    </form>
  );
}

function RequestChangeSheet({ open, onClose, busy, error, onSubmit }: { open: boolean; onClose: () => void; busy: boolean; error: string | null; onSubmit: (message: string) => void }) {
  const say = useSay();
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState(false);
  const missing = !message.trim();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Ce n'est pas possible"
      description={say("Explique pourquoi : le coach verra ton message et pourra proposer un autre créneau", "Expliquez pourquoi : le coach verra votre message et pourra proposer un autre créneau")}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>
            Retour
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              setTouched(true);
              if (!missing) onSubmit(message.trim());
            }}
          >
            Demander un autre créneau
          </Button>
        </div>
      }
    >
      <Field label="Message au coach" required error={touched && missing ? "Un message est obligatoire." : undefined}>
        {(props) => <Textarea {...props} rows={5} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. : le gymnase est réservé pour un tournoi ce week-end-là." />}
      </Field>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
    </Sheet>
  );
}

function ProposeSheet({
  open,
  onClose,
  source,
  request,
  timezone,
  venues,
  onProposed,
}: {
  open: boolean;
  onClose: () => void;
  source: DerogationSource;
  request: DerogationRequestDetailDto;
  timezone: string;
  venues: ClubVenueDto[];
  onProposed: (next: DerogationRequestDetailDto) => void;
}) {
  const say = useSay();
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<SlotSelection | null>(null);
  const [message, setMessage] = useState("");
  /** Créneau pris entre-temps : la liste est relue. */
  const [planning, setPlanning] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!slot) return;
    setSending(true);
    setError(null);
    try {
      const next = await derogationClient(source).propose(request.id, { requestedStartAt: slot.startAt, requestedVenueId: slot.venueId, message: message.trim() || null });
      setDate(null);
      setSlot(null);
      setMessage("");
      onProposed(next);
    } catch (err) {
      if (err instanceof ApiError && err.code === "DEROGATION_SLOT_CONFLICT") {
        setSlot(null);
        setPlanning((n) => n + 1);
      }
      setError(err instanceof ApiError ? err.message : "Le créneau n'est pas parti. À réessayer.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width="wide"
      title="Proposer un autre créneau"
      description="Le coordinateur recevra le nouveau créneau dans la conversation"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>
            Retour
          </Button>
          <Button variant="primary" loading={sending} disabled={!slot} onClick={submit}>
            {slot ? `Proposer ${slot.localStart}` : say("Choisis un créneau", "Choisissez un créneau")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
        <DateChooser
          timezone={timezone}
          value={date}
          onChange={(d) => {
            if (d !== date) setSlot(null);
            setDate(d);
          }}
        />
        {date ? <SlotChooser key={planning} source={source} matchId={request.match.id} date={date} timezone={timezone} venues={venues} value={slot} onChange={setSlot} /> : null}
        <Field label="Message" optional>
          {(props) => <Textarea {...props} rows={2} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
      </div>
    </Sheet>
  );
}

/**
 * Pré-remplissage de la demande officielle FBI à partir du créneau demandé
 * (fuseau du club) : la date/l'horaire ne sont cochés que s'ils changent
 * réellement par rapport au calendrier officiel actuel.
 */
function officialPrefill(request: DerogationRequestDetailDto, timezone: string): Partial<OfficialFormState> {
  const requested = new Date(request.requestedStartAt);
  const current = request.officialSchedule.currentScheduledAt ?? request.originalScheduledAt;
  const newDate = localDateKey(requested, timezone);
  const newTime = formatTime(request.requestedStartAt, timezone);
  const sameDate = current ? localDateKey(new Date(current), timezone) === newDate : false;
  const sameTime = current ? formatTime(current, timezone) === newTime : false;
  // Salle : cochée si le gymnase demandé n'est pas celui du match (libellé FBI « NOM - VILLE »).
  const venue = request.requestedVenue;
  const otherVenue = !!venue && !(request.match.venueName ?? "").toUpperCase().startsWith(venue.name.toUpperCase());
  return { modifierDate: !sameDate, dateDerogation: newDate, modifierHoraire: !sameTime, horaire: newTime, modifierSalle: otherVenue, clubVenueId: venue?.id ?? "" };
}
