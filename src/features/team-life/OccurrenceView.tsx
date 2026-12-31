"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Ban, CalendarClock, Check, ChevronRight, RotateCcw } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { cn } from "@/components/ui/cn";
import type { ReminderStatusDto, TrainingAttendanceValue, TrainingOccurrenceDetailDto, TrainingOccurrenceDto } from "@/lib/api/teamLife";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { CountsRow } from "./CountsRow";
import { LocationPicker, locationBody, type LocationValue, type VenueOption } from "./LocationPicker";
import { countsSummary, dateKeyOf, dayOf, locationLabel, longDay, responseLabel, timeOf } from "./labels";
import { RemindBlock } from "./RemindBlock";
import type { TeamLifeClient } from "./team-life-client";

type Marks = Record<string, TrainingAttendanceValue | null>;
type Mode = "view" | "edit" | "cancel";

/**
 * Détail d'une séance (coach / admin) : qui vient, qui ne vient pas, qui n'a
 * pas répondu ; annuler (la séance reste visible « annulée »), rétablir, ou
 * modifier CETTE séance seulement (le créneau ne change pas). Dès le début,
 * la page devient l'appel.
 */
export function OccurrenceView({ occurrenceId, onClose, client, venues, timezone, onChanged, onFailure }: { occurrenceId: string; onClose: () => void; client: TeamLifeClient; venues: VenueOption[]; timezone: string; onChanged: (training: TrainingOccurrenceDto, silent?: boolean) => void; /** Envoi raté après la fermeture : dit dans la liste. */ onFailure: (message: string) => void }) {
  const [detail, setDetail] = useState<TrainingOccurrenceDetailDto | null>(null);
  // L'heure, relue au début et à la fin de la séance (jamais `Date.now()` pendant le rendu).
  const [now, setNow] = useState(0);
  const [marks, setMarks] = useState<Marks>({});
  // Relevé déjà fait (au moins une présence enregistrée) : on ne remplit plus rien à la place du coach.
  const [recorded, setRecorded] = useState(false);
  const recordedRef = useRef(false);
  // `current` : à l'écran, relu au moment de l'envoi. `saved` : ce que le serveur sait, où revenir après un échec.
  const current = useRef<Marks>({});
  const saved = useRef<Marks>({});
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Un envoi à la fois, dans l'ordre des gestes.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [attempt, setAttempt] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  // Relances de la séance : quota porté par le détail dès l'ouverture, mis à jour avec la réponse de chaque relance.
  const [reminders, setReminders] = useState<ReminderStatusDto | null>(null);
  const [edit, setEdit] = useState<{ date: string; startTime: string; endTime: string; location: LocationValue } | null>(null);

  useEffect(() => {
    let cancelled = false;
    client
      .detail(occurrenceId)
      .then((d) => {
        if (cancelled) return;
        setNow(Date.now());
        const already = d.roster.some((r) => r.attendance !== null);
        recordedRef.current = already;
        setRecorded(already);
        // Pas encore relevé : on part des réponses, seul « Absent·e » donne Absent.
        const initial: Marks = Object.fromEntries(d.roster.map((r) => [r.licencie.id, r.attendance ?? (!already && r.response === "ABSENT" ? "ABSENT" : null)]));
        current.current = initial;
        saved.current = initial;
        setMarks(initial);
        setReminders(d.reminders);
        setDetail(d);
      })
      .catch((err: unknown) => !cancelled && setLoadError(err instanceof Error ? err.message : "Chargement impossible."));
    return () => {
      cancelled = true;
    };
  }, [client, occurrenceId, attempt]);

  const t = detail?.training;
  // Séance commencée : relevé des absents / retards (présence réelle, ≠ réponse prévue).
  const started = t ? Date.parse(t.startsAt) <= now : false;
  const past = t ? Date.parse(t.endsAt) < now : false;

  // Page gardée ouverte : elle devient l'appel au début de la séance, et se ferme aux changements à la fin.
  useEffect(() => {
    if (!t) return;
    const next = [t.startsAt, t.endsAt].map((iso) => Date.parse(iso) + 1000).find((at) => at > now + 1000);
    if (!next) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(next - now, 2_000_000_000));
    return () => clearTimeout(timer);
  }, [t, now]);

  // La séance remplace la liste : on repart du haut ; le titre est annoncé une fois connu.
  const ready = Boolean(t);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: "center" });
  }, [occurrenceId, ready]);
  const quota = reminders ?? detail?.reminders;

  async function remindTraining(message?: string) {
    const result = await client.remindTraining(occurrenceId, message);
    setReminders(result.reminders);
  }

  async function run(action: () => Promise<TrainingOccurrenceDto>) {
    setBusy(true);
    setError(null);
    try {
      const updated = await action();
      setDetail((d) => (d ? { ...d, training: updated } : d));
      setNow(Date.now());
      onChanged(updated);
      setMode("view");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    if (!t) return;
    setError(null);
    setEdit({ date: dateKeyOf(t.startsAt, timezone), startTime: timeOf(t.startsAt, timezone), endTime: timeOf(t.endsAt, timezone), location: { clubVenueId: t.location.clubVenueId, locationLabel: t.location.clubVenueId ? null : t.location.label } });
    setMode("edit");
  }

  /**
   * Présent / Retard / Absent : enregistré tout de suite. Le premier envoi
   * porte toute la feuille (jamais de relevé à moitié fait), les suivants la
   * seule ligne corrigée. Retour en arrière si l'envoi échoue.
   */
  function save(change?: { licencieId: string; status: TrainingAttendanceValue }) {
    if (!t || !detail) return;
    if (change) current.current = { ...current.current, [change.licencieId]: change.status };
    setMarks(current.current);
    setError(null);
    setSaving(true);
    queue.current = queue.current.then(async () => {
      // La feuille se lit au moment de l'envoi : un geste refusé entre-temps n'y est plus.
      const sent = change && recordedRef.current ? [change] : detail.roster.map((r) => ({ licencieId: r.licencie.id, status: current.current[r.licencie.id] ?? ("PRESENT" as const) }));
      try {
        const updated = await client.markSheet(t.id, sent);
        recordedRef.current = true;
        saved.current = { ...saved.current, ...Object.fromEntries(sent.map((m) => [m.licencieId, m.status])) };
        setRecorded(true);
        onChanged(updated, true);
      } catch {
        // Retour à ce que le serveur sait, sauf si un geste plus récent a remplacé celui-ci.
        if (change && current.current[change.licencieId] === change.status) {
          current.current = { ...current.current, [change.licencieId]: saved.current[change.licencieId] ?? null };
          setMarks(current.current);
        }
        const message = change ? "La présence n'a pas pu être enregistrée. Réessaie." : "Les présences n'ont pas pu être enregistrées. Réessaie.";
        if (mounted.current) setError(message);
        else onFailure(message);
      } finally {
        setSaving(false);
      }
    });
  }

  const roster = detail?.roster ?? [];
  const scheduled = t?.status === "scheduled";
  const calling = Boolean(started && scheduled && t?.canManage && roster.length);
  const place = t ? locationLabel(t.location) : null;
  const summary = marksSummary(roster.map((r) => marks[r.licencie.id] ?? "PRESENT"));

  const lines = calling ? roster : [...roster].sort((a, b) => ORDER.indexOf(a.response) - ORDER.indexOf(b.response));
  const visible = calling || showAll || lines.length <= SHOWN ? lines : lines.slice(0, SHOWN - 2);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onClose} className="-ml-2 inline-flex min-h-11 w-fit items-center gap-1.5 px-2 text-[15px] font-medium text-muted hover:text-foreground">
          <ArrowLeft aria-hidden strokeWidth={1.5} className="size-4" />
          Entraînements
        </button>
        <h1 ref={title} tabIndex={-1} className="type-title scroll-mt-24 text-foreground outline-none">
          {!t ? "Séance" : calling ? "L'appel" : longDay(t.startsAt, timezone)}
        </h1>
        {t ? (
          <p className="text-reflow text-[17px] leading-snug text-muted">
            Entraînement {t.team.name}
            {calling ? `, ${dayOf(t.startsAt, timezone)}` : ""}, {timeOf(t.startsAt, timezone)} à {timeOf(t.endsAt, timezone)}
          </p>
        ) : null}
        {t && (place || !scheduled || t.isModified || past) ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {place ? (
              <div className="inline-flex items-center gap-1 text-[15px] text-muted [&_svg]:size-4">
                <GymAddressLink label={t.location.label} address={t.location.address} />
              </div>
            ) : null}
            {scheduled ? null : <StatusBadge tone="danger">Annulé{t.cancelReason ? `, ${t.cancelReason}` : ""}</StatusBadge>}
            {t.isModified ? <StatusBadge tone="warning">Modifié</StatusBadge> : null}
            {past ? <StatusBadge tone="neutral">Terminée</StatusBadge> : null}
          </div>
        ) : null}
      </div>

      {loadError ? (
        <ErrorState
          title="Séance indisponible"
          description={loadError}
          action={
            <Button onClick={() => (setLoadError(null), setAttempt((n) => n + 1))}>
              Réessayer
            </Button>
          }
        />
      ) : !detail || !t ? (
        <ListSkeleton rows={5} />
      ) : (
        <div className={cn("grid gap-6", calling && "lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start")}>
          <div className="flex min-w-0 flex-col gap-6">
            {t.counts && !calling ? (
              <div className="surface-card flex flex-col gap-5 p-5">
                <CountsRow
                  items={[
                    { label: t.counts.present > 1 ? "présents" : "présent", value: t.counts.present },
                    { label: t.counts.absent > 1 ? "absents" : "absent", value: t.counts.absent },
                    { label: t.counts.uncertain > 1 ? "incertains" : "incertain", value: t.counts.uncertain },
                    { label: "sans réponse", value: t.counts.noResponse },
                  ]}
                />
                {t.canManage && scheduled && !started && t.counts.noResponse > 0 && quota ? (
                  <RemindBlock
                    text={`Rappel : merci de répondre pour l'entraînement ${t.team.name} du ${dayOf(t.startsAt, timezone)} à ${timeOf(t.startsAt, timezone)} sur Ball Manager. En attente : ${waiting(detail).join(", ")}.`}
                    firstNames={waiting(detail)}
                    remindedAt={quota.history.reduce<string | null>((latest, h) => (!latest || Date.parse(h.at) > Date.parse(latest) ? h.at : latest), null)}
                    reminders={quota}
                    timezone={timezone}
                    onRemind={remindTraining}
                  />
                ) : null}
              </div>
            ) : null}

            <section aria-labelledby="roster-title" className="flex flex-col gap-3">
              {calling ? (
                <>
                  <h2 id="roster-title" className="sr-only">
                    Joueurs
                  </h2>
                  {t.counts ? <p className="px-1 text-sm text-muted">Réponses avant la séance : {countsSummary(t.counts).replaceAll(" · ", ", ")}</p> : null}
                </>
              ) : (
                <SectionHeader id="roster-title" title="Réponses" />
              )}
              {roster.length === 0 ? (
                <p className="surface-card p-5 text-[15px] text-muted">Aucun joueur n&apos;est rattaché à cette équipe pour l&apos;instant (liste des joueurs).</p>
              ) : (
                <ul ref={list} tabIndex={-1} className={cn("surface-card @container divide-y divide-border px-4 outline-none sm:px-5", calling && "max-lg:[&_button]:scroll-mb-64")}>
                  {visible.map((r) => (
                    <li key={r.licencie.id} className={cn("flex items-center gap-3 py-3", calling && "flex-wrap gap-y-2.5 @xl:flex-nowrap")}>
                      <PersonAvatar name={`${r.licencie.firstName} ${r.licencie.lastName}`} src={r.licencie.photoUrl} />
                      <div className={cn("min-w-0 flex-1", calling && "@xl:flex @xl:items-center @xl:gap-3")}>
                        <p className="text-reflow text-base font-semibold tracking-[-0.02em] text-foreground @xl:flex-1">
                          {r.licencie.firstName} {r.licencie.lastName}
                        </p>
                        {calling ? <p className="text-sm text-muted @xl:w-44">{r.response ? `Avait dit ${responseLabel(r.response).toLowerCase()}` : "Sans réponse"}</p> : null}
                      </div>
                      {calling ? (
                        <ChoiceSegments
                          items={ATTENDANCE_CHOICES}
                          value={marks[r.licencie.id] ?? "PRESENT"}
                          onChange={(status) => save({ licencieId: r.licencie.id, status })}
                          label={`Présence de ${r.licencie.firstName}`}
                          className="@xl:w-72"
                        />
                      ) : (
                        <span className={cn("shrink-0 text-sm font-semibold", r.response ? ANSWER_TONE[r.response] : "text-muted")}>{r.response ? responseLabel(r.response) : "Sans réponse"}</span>
                      )}
                    </li>
                  ))}
                  {visible.length < lines.length ? (
                    <li>
                      <button type="button" onClick={() => (setShowAll(true), list.current?.focus({ preventScroll: true }))} className="min-h-12 w-full text-[15px] font-medium text-muted hover:text-foreground">
                        Voir les {lines.length} joueurs
                      </button>
                    </li>
                  ) : null}
                </ul>
              )}
            </section>
          </div>

          {calling ? (
            // Téléphone : au-dessus de la barre du bas, toujours sous le pouce. Ordinateur : à droite de la liste.
            <div className="surface-glass surface-floating sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 flex flex-col gap-2.5 rounded-[var(--radius-xl)] p-3 lg:bottom-auto lg:top-24 lg:p-5">
              <p ref={status} tabIndex={-1} role="status" className="px-2 text-center text-sm font-medium text-foreground outline-none lg:px-0 lg:text-left">
                {recorded ? `Présences enregistrées : ${summary}` : summary}
              </p>
              <p className={cn("text-sm text-muted lg:block", recorded ? "text-center lg:text-left" : "hidden")}>{recorded ? "Toute correction est enregistrée aussitôt" : "Rempli d'après les réponses. Corrige ce qui a changé, puis valide."}</p>
              {recorded ? null : (
                <Button
                  variant="primary"
                  size="lg"
                  icon={<Check />}
                  loading={saving}
                  onClick={() => {
                    save();
                    status.current?.focus({ preventScroll: true });
                  }}
                >
                  {saving ? "Enregistrement…" : "Valider les présences"}
                </Button>
              )}
              {error && mode === "view" ? <FormMessage tone="danger">{error}</FormMessage> : null}
            </div>
          ) : null}

          {t.canManage && !past ? (
            <ul className="surface-card divide-y divide-border px-4 sm:px-5">
              {scheduled ? (
                <>
                  <ActionLine icon={<CalendarClock />} title="Modifier cette séance" detail="Date, heures ou lieu, pour ce jour seulement" onClick={startEdit} />
                  <ActionLine icon={<Ban />} title="Annuler la séance" detail="Elle reste visible, les familles sont prévenues" onClick={() => (setError(null), setMode("cancel"))} />
                </>
              ) : (
                <ActionLine icon={<RotateCcw />} title="Rétablir la séance" detail="Les joueurs peuvent de nouveau répondre" busy={busy} onClick={() => void run(() => client.restore(t.id))} />
              )}
            </ul>
          ) : null}
          {error && !calling && mode === "view" ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      )}

      {t && edit ? (
        <Sheet
          open={mode === "edit"}
          onClose={() => setMode("view")}
          title="Modifier cette séance"
          description="Le créneau habituel reste le même pour les autres semaines"
          footer={
            <Footer onBack={() => setMode("view")}>
              <Button
                variant="primary"
                loading={busy}
                onClick={() => {
                  if (edit.endTime <= edit.startTime) return setError("L'heure de fin doit être après l'heure de début.");
                  void run(() => client.updateOccurrence(t.id, { date: edit.date, startTime: edit.startTime, endTime: edit.endTime, ...locationBody(edit.location) }));
                }}
              >
                Enregistrer cette séance
              </Button>
            </Footer>
          }
        >
          <div className="flex flex-col gap-4">
            <Field label="Date">{(props) => <Input type="date" {...props} value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Début">{(props) => <Input type="time" {...props} value={edit.startTime} step={300} onChange={(e) => setEdit({ ...edit, startTime: e.target.value })} />}</Field>
              <Field label="Fin">{(props) => <Input type="time" {...props} value={edit.endTime} step={300} onChange={(e) => setEdit({ ...edit, endTime: e.target.value })} />}</Field>
            </div>
            <LocationPicker idPrefix={`occ-${t.id}`} venues={venues} value={edit.location} onChange={(location) => setEdit({ ...edit, location })} />
            {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
          </div>
        </Sheet>
      ) : null}

      {t ? (
        <Sheet
          open={mode === "cancel"}
          onClose={() => setMode("view")}
          title="Annuler la séance ?"
          description="Elle reste visible, marquée « annulée ». Plus personne ne pourra y répondre, et les familles sont prévenues."
          side="bottom"
          footer={
            <Footer onBack={() => setMode("view")}>
              <Button variant="primary" loading={busy} onClick={() => void run(() => client.cancel(t.id, reason.trim() || null))}>
                Annuler la séance
              </Button>
            </Footer>
          }
        >
          <div className="flex flex-col gap-4">
            <Field label="Motif" optional hint="Lu par les familles dans le planning, par exemple « gymnase indisponible »">
              {(props) => <Input {...props} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}
            </Field>
            {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

function Footer({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="ghost" onClick={onBack}>
        Retour
      </Button>
      {children}
    </div>
  );
}

function ActionLine({ icon, title, detail, busy, onClick }: { icon: ReactNode; title: string; detail: string; busy?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" disabled={busy} aria-label={title} onClick={onClick} className="row-link flex min-h-16 w-full items-center gap-3.5 py-3 text-left disabled:opacity-50">
        <span aria-hidden className="inline-flex text-muted [&_svg]:size-5 [&_svg]:stroke-[1.7]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
          <span className="block text-sm text-muted">{detail}</span>
        </span>
        <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
      </button>
    </li>
  );
}

/** « 8 présents, 1 retard, 1 absent ». */
function marksSummary(values: TrainingAttendanceValue[]): string {
  const part = (value: TrainingAttendanceValue, word: string) => {
    const n = values.filter((v) => v === value).length;
    return n ? `${n} ${word}${n > 1 ? "s" : ""}` : null;
  };
  return [part("PRESENT", "présent"), part("LATE", "retard"), part("ABSENT", "absent")].filter(Boolean).join(", ");
}

/** Prénoms des joueurs sans réponse (effectif de la séance). */
function waiting(detail: TrainingOccurrenceDetailDto): string[] {
  return detail.roster.filter((r) => r.response === null).map((r) => r.licencie.firstName);
}

const ATTENDANCE_CHOICES = [
  { value: "PRESENT", label: "Présent·e" },
  { value: "LATE", label: "Retard", tone: "warning" },
  { value: "ABSENT", label: "Absent·e", tone: "danger" },
] as const satisfies readonly { value: TrainingAttendanceValue; label: string; tone?: "warning" | "danger" }[];

/** Au-delà, « Voir les n joueurs ». */
const SHOWN = 10;
type Response = TrainingOccurrenceDetailDto["roster"][number]["response"];
/** Avant la séance : qui relancer d'abord, puis qui manque. */
const ORDER: Response[] = [null, "ABSENT", "UNCERTAIN", "PRESENT"];
const ANSWER_TONE: Record<NonNullable<Response>, string> = { PRESENT: "text-success", ABSENT: "text-danger", UNCERTAIN: "text-warning" };
