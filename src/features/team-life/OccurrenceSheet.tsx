"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Check, Clock, HelpCircle, Pencil, RotateCcw, X } from "lucide-react";
import { PersonAvatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, FormMessage, Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { cn } from "@/components/ui/cn";
import type { ReminderStatusDto, TrainingAttendanceValue, TrainingOccurrenceDetailDto, TrainingOccurrenceDto } from "@/lib/api/teamLife";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { LocationPicker, locationBody, type LocationValue, type VenueOption } from "./LocationPicker";
import { dateKeyOf, dayOf, locationLabel, responseLabel, timeOf } from "./labels";
import { RemindBlock } from "./RemindBlock";
import { ChoiceButtons, type Choice } from "./ResponseButtons";
import type { TeamLifeClient } from "./team-life-client";

type Mode = "view" | "edit" | "cancel";

/**
 * Détail d'une séance (coach / admin) : qui vient, qui ne vient pas, qui n'a
 * pas répondu ; annuler (la séance reste visible « annulée »), rétablir, ou
 * modifier CETTE séance seulement (le créneau ne change pas).
 */
export function OccurrenceSheet({ occurrenceId, onClose, client, venues, timezone, onChanged }: { occurrenceId: string; onClose: () => void; client: TeamLifeClient; venues: VenueOption[]; timezone: string; onChanged: (training: TrainingOccurrenceDto, silent?: boolean) => void }) {
  const [detail, setDetail] = useState<TrainingOccurrenceDetailDto | null>(null);
  // Séance terminée : figé au chargement (jamais `Date.now()` pendant le rendu).
  const [past, setPast] = useState(false);
  // Séance commencée : relevé des absents / retards (présence réelle, ≠ réponse prévue).
  const [started, setStarted] = useState(false);
  const [marks, setMarks] = useState<Record<string, TrainingAttendanceValue | null>>({});
  // Relevé déjà fait (au moins une présence enregistrée) : on ne remplit plus rien à la place du coach.
  const [recorded, setRecorded] = useState(false);
  const recordedRef = useRef(false);
  // Un envoi à la fois, dans l'ordre des gestes.
  const queue = useRef<Promise<void>>(Promise.resolve());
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
        setPast(new Date(d.training.endsAt).getTime() < Date.now());
        setStarted(new Date(d.training.startsAt).getTime() <= Date.now());
        const already = d.roster.some((r) => r.attendance !== null);
        recordedRef.current = already;
        setRecorded(already);
        // Pas encore relevé : on part des réponses, seul « Absent·e » donne Absent.
        setMarks(Object.fromEntries(d.roster.map((r) => [r.licencie.id, r.attendance ?? (!already && r.response === "ABSENT" ? "ABSENT" : null)])));
        setReminders(d.reminders);
        setDetail(d);
      })
      .catch((err: unknown) => !cancelled && setLoadError(err instanceof Error ? err.message : "Chargement impossible."));
    return () => {
      cancelled = true;
    };
  }, [client, occurrenceId]);

  const t = detail?.training;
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
    const previous = change ? (marks[change.licencieId] ?? null) : null;
    const next = change ? { ...marks, [change.licencieId]: change.status } : marks;
    setMarks(next);
    setError(null);
    queue.current = queue.current.then(async () => {
      try {
        const updated = await client.markSheet(t.id, change && recordedRef.current ? [change] : detail.roster.map((r) => ({ licencieId: r.licencie.id, status: next[r.licencie.id] ?? "PRESENT" })));
        recordedRef.current = true;
        setRecorded(true);
        onChanged(updated, true);
      } catch {
        if (change) setMarks((m) => ({ ...m, [change.licencieId]: previous }));
        setError(change ? "Impossible d'enregistrer la présence." : "Impossible d'enregistrer les présences.");
      }
    });
  }

  const title = t ? `Entraînement ${dayOf(t.startsAt, timezone)}` : "Séance";

  const attending = Boolean(started && t?.status === "scheduled" && t.canManage && detail?.roster.length);
  const validate =
    attending && !recorded && detail ? (
      <div className="flex flex-col gap-1.5">
        <Button variant="primary" icon={<Check />} onClick={() => save()}>
          Valider les présences
        </Button>
        <p className="type-meta text-center">{marksSummary(detail.roster.map((r) => marks[r.licencie.id] ?? "PRESENT"))}</p>
      </div>
    ) : null;

  const actions =
    !t || past ? undefined : mode === "edit" && edit ? (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => setMode("view")}>
          Retour
        </Button>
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
      </div>
    ) : mode === "cancel" ? (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => setMode("view")}>
          Retour
        </Button>
        <Button variant="danger" loading={busy} onClick={() => void run(() => client.cancel(t.id, reason.trim() || null))}>
          Annuler la séance
        </Button>
      </div>
    ) : t.status === "cancelled" ? (
      <Button variant="secondary" icon={<RotateCcw />} loading={busy} onClick={() => void run(() => client.restore(t.id))}>
        Rétablir la séance
      </Button>
    ) : (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="danger-ghost" icon={<Ban />} onClick={() => setMode("cancel")}>
          Annuler la séance
        </Button>
        <Button variant="secondary" icon={<Pencil />} onClick={startEdit}>
          Modifier cette séance
        </Button>
      </div>
    );

  const footer =
    validate && mode === "view" ? (
      <div className="flex flex-col gap-3">
        {validate}
        {actions}
      </div>
    ) : (
      actions
    );

  return (
    <Sheet open onClose={onClose} title={title} description={t ? `${t.team.name} · ${timeOf(t.startsAt, timezone)}–${timeOf(t.endsAt, timezone)}` : undefined} footer={footer}>
      {loadError ? (
        <ErrorState title="Séance indisponible" description={loadError} />
      ) : !detail || !t ? (
        <ListSkeleton rows={5} />
      ) : mode === "edit" && edit ? (
        <div className="flex flex-col gap-4">
          <p className="type-meta">Seule cette séance change ; le créneau habituel reste le même pour les autres semaines.</p>
          <Field label="Date">{(props) => <Input type="date" {...props} value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} />}</Field>
          <div className="grid grid-cols-2 gap-2">
            <Input type="time" aria-label="Début" value={edit.startTime} step={300} onChange={(e) => setEdit({ ...edit, startTime: e.target.value })} />
            <Input type="time" aria-label="Fin" value={edit.endTime} step={300} onChange={(e) => setEdit({ ...edit, endTime: e.target.value })} />
          </div>
          <LocationPicker idPrefix={`occ-${t.id}`} venues={venues} value={edit.location} onChange={(location) => setEdit({ ...edit, location })} />
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      ) : mode === "cancel" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">La séance restera visible, marquée « annulée ». Plus personne ne pourra y répondre, et les familles sont prévenues.</p>
          <Field label="Motif" optional hint="Visible par les familles dans le planning, par exemple « gymnase indisponible »">
            {(props) => <Input {...props} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            {t.status === "cancelled" ? <StatusBadge tone="danger">Annulée{t.cancelReason ? `, ${t.cancelReason}` : ""}</StatusBadge> : null}
            {t.isModified ? <StatusBadge tone="warning">Modifiée</StatusBadge> : null}
            {past ? <StatusBadge tone="neutral">Terminée</StatusBadge> : null}
            {locationLabel(t.location) ? (
              <div className="type-meta inline-flex items-center gap-1 [&_svg]:size-3.5">
                <GymAddressLink label={t.location.label} address={t.location.address} />
              </div>
            ) : null}
          </div>

          {t.counts && started ? <p className="type-meta -mb-3">Réponses données avant la séance :</p> : null}
          {t.counts ? (
            <dl className="grid grid-cols-4 gap-2">
              {(
                [
                  ["Présents", t.counts.present, "text-success"],
                  ["Absents", t.counts.absent, "text-danger"],
                  ["Incertains", t.counts.uncertain, "text-warning"],
                  ["Sans réponse", t.counts.noResponse, "text-muted"],
                ] as const
              ).map(([label, value, tone]) => (
                <div key={label} className="flex flex-col items-center rounded-[var(--radius-md)] border border-border bg-surface-raised px-1 py-2.5 text-center">
                  <dd className={cn("type-numeric text-xl font-medium", tone)}>{value}</dd>
                  <dt className="text-xs font-medium text-muted">{label}</dt>
                </div>
              ))}
            </dl>
          ) : null}

          {t.canManage && t.status === "scheduled" && !started && t.counts && t.counts.noResponse > 0 && quota ? (
            <RemindBlock
              text={`Rappel : merci de répondre pour l'entraînement ${t.team.name} du ${dayOf(t.startsAt, timezone)} à ${timeOf(t.startsAt, timezone)} sur Ball Manager. En attente : ${waiting(detail).join(", ")}.`}
              firstNames={waiting(detail)}
              remindedAt={quota.history.reduce<string | null>((latest, h) => (!latest || Date.parse(h.at) > Date.parse(latest) ? h.at : latest), null)}
              reminders={quota}
              timezone={timezone}
              onRemind={remindTraining}
            />
          ) : null}

          {started && t.status === "scheduled" && detail.roster.length ? (
            recorded ? (
              <p className="type-meta" role="status">
                Présences enregistrées : {marksSummary(detail.roster.map((r) => marks[r.licencie.id] ?? "PRESENT"))}. Toute correction est enregistrée aussitôt.
              </p>
            ) : (
              <p className="type-meta">Rempli d&apos;après les réponses des familles, rappelées à droite. À corriger si besoin, puis à valider.</p>
            )
          ) : null}
          {detail.roster.length === 0 ? (
            <p className="type-meta">Aucun joueur n&apos;est rattaché à cette équipe pour l&apos;instant (liste des joueurs).</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface-raised">
              {detail.roster.map((r) => (
                <li key={r.licencie.id} className="flex flex-col gap-2 px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <PersonAvatar name={`${r.licencie.firstName} ${r.licencie.lastName}`} src={r.licencie.photoUrl} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                      {r.licencie.firstName} {r.licencie.lastName}
                    </span>
                    <ResponsePill response={r.response} />
                  </div>
                  {started && t.status === "scheduled" ? (
                    <ChoiceButtons
                      choices={ATTENDANCE_CHOICES}
                      value={marks[r.licencie.id] ?? "PRESENT"}
                      onChange={(v) => save({ licencieId: r.licencie.id, status: v })}
                      label={`Présence de ${r.licencie.firstName}`}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        </div>
      )}
    </Sheet>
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

const ATTENDANCE_CHOICES: Choice<TrainingAttendanceValue>[] = [
  { value: "PRESENT", label: "Présent·e", icon: <Check />, tone: "success" },
  { value: "LATE", label: "Retard", icon: <Clock />, tone: "warning" },
  { value: "ABSENT", label: "Absent·e", icon: <X />, tone: "danger" },
];

function ResponsePill({ response }: { response: TrainingOccurrenceDetailDto["roster"][number]["response"] }) {
  if (!response) return <StatusBadge size="sm" tone="neutral">Sans réponse</StatusBadge>;
  const tone = response === "PRESENT" ? "success" : response === "ABSENT" ? "danger" : "warning";
  const Icon = response === "PRESENT" ? Check : response === "ABSENT" ? X : HelpCircle;
  return (
    <StatusBadge size="sm" tone={tone} icon={<Icon />}>
      {responseLabel(response)}
    </StatusBadge>
  );
}
