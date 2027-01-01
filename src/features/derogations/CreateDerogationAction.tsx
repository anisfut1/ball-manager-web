"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";
import { longDay } from "@/features/admin/derogation-groups";
import { MAYBE_SENT } from "./maybe-sent";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { displayName } from "@/lib/ui/display-name";
import { Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { CreateDerogationDto, CreateDerogationResultDto } from "@/lib/api/matches";

export type FormState = {
  modifierDate: boolean;
  dateDerogation: string; // <input type="date"> → "YYYY-MM-DD"
  modifierHoraire: boolean;
  horaire: string; // <input type="time"> → "HH:MM", même format que FBI
  inverserRencontre: boolean;
  inverserEquipe: boolean;
  modifierSalle: boolean;
  clubVenueId: string;
  motif: string;
};

const INITIAL_FORM: FormState = {
  modifierDate: false,
  dateDerogation: "",
  modifierHoraire: false,
  horaire: "",
  inverserRencontre: false,
  inverserEquipe: false,
  modifierSalle: false,
  clubVenueId: "",
  motif: "",
};

type Status = { kind: "success" | "error" | "warning"; text: string } | null;

/**
 * "on a vu comment accepter ou refuser une dérog, mtn faut en créer une.
 * (sur chaque rencontre faut un bouton "Créer une dérogation") On va dans
 * dérog > état : à créer > on cherche la rencontre concernée > on remplit
 * et choisi le motif, et on envoie de la meme facon que pour accpter ou
 * refuser" (demande du club, 2026-09-28). ÉCRIT réellement sur FBI/FFBB,
 * jamais annulable depuis cet outil une fois envoyée — "on cherche la
 * rencontre concernée" est fait côté SERVEUR (à partir du `matchId` déjà
 * connu), jamais une recherche manuelle ici.
 *
 * Champs REELS confirmés par le formulaire de création FBI (voir
 * ball-manager-back/docs/FBI.md) : modifier date/horaire (chacun affiche son
 * propre champ, comme sur FBI), inverser la rencontre / inverser seulement
 * les équipes (mutuellement exclusives, même règle que le JS réel de la
 * page), motif obligatoire. Modifier la salle (2026-10-20) : un des
 * gymnases du club, retrouvé sur FBI par son nom côté serveur — proposé
 * quand la liste des gymnases est fournie (`venues`).
 */
export function CreateDerogationAction({
  title,
  clubId,
  matchId,
  submit: submitOverride,
  initial,
  openLabel = "Créer une dérogation",
  onSuccess,
  venues = [],
}: {
  /** « U15 M contre Union du Lac », redit avant l'envoi. */
  title?: string;
  clubId: string;
  matchId: string;
  /** Autre déclencheur du MÊME envoi FBI (ex. depuis une demande interne, retour du club 2026-10-01). */
  submit?: (body: CreateDerogationDto) => Promise<CreateDerogationResultDto>;
  /** Pré-remplissage (ex. date et heure du créneau demandé par le coach). */
  initial?: Partial<FormState>;
  openLabel?: string;
  onSuccess?: () => void;
  /** Gymnases du club (actifs) : active « Modifier la salle ». */
  venues?: { id: string; name: string; active?: boolean }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const startForm = { ...INITIAL_FORM, ...initial };
  const [form, setForm] = useState<FormState>(startForm);
  const [confirming, setConfirming] = useState(false);
  /** Partie, ou peut-être partie : plus d'envoi depuis cette page, pour ne jamais créer deux demandes. */
  const [sent, setSent] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  function reset() {
    setForm(startForm);
    setStatus(null);
    setOpen(false);
  }

  const motifValide = form.motif.trim().length > 0;
  const dateValide = !form.modifierDate || form.dateDerogation.length > 0;
  const horaireValide = !form.modifierHoraire || form.horaire.length > 0;
  const salleValide = !form.modifierSalle || form.clubVenueId.length > 0;
  const inversionValide = !(form.inverserRencontre && form.inverserEquipe);
  const auMoinsUneModification = form.modifierDate || form.modifierHoraire || form.modifierSalle || form.inverserRencontre || form.inverserEquipe;
  const formValide = motifValide && dateValide && horaireValide && salleValide && inversionValide && auMoinsUneModification;
  const salles = venues.filter((venue) => venue.active !== false || venue.id === form.clubVenueId);

  function submit() {
    startTransition(async () => {
      setStatus(null);
      try {
        // "DD/MM/YYYY" — format FBI réel (voir rencontreDateRencontre sur la
        // page de création), jamais celui de <input type="date"> ("YYYY-MM-DD").
        const [year, month, day] = form.dateDerogation.split("-");
        const dateDerogation = form.modifierDate && year && month && day ? `${day}/${month}/${year}` : null;

        const body: CreateDerogationDto = {
          motif: form.motif.trim(),
          modifierDate: form.modifierDate,
          dateDerogation,
          modifierHoraire: form.modifierHoraire,
          horaire: form.modifierHoraire ? form.horaire : null,
          inverserRencontre: form.inverserRencontre,
          inverserEquipe: form.inverserEquipe,
          modifierSalle: form.modifierSalle,
          clubVenueId: form.modifierSalle ? form.clubVenueId : null,
        };
        const result = submitOverride ? await submitOverride(body) : await browserApi.matches.createDerogation(clubId, matchId, body);

        if (result.outcome === "success") {
          setStatus({ kind: "success", text: "Dérogation créée sur FBI." });
          setSent(true);
          setOpen(false);
          onSuccess?.();
          router.refresh();
        } else if (result.outcome === "error") {
          setStatus({ kind: "error", text: result.message ?? "FBI a rejeté la création." });
        } else {
          setStatus({ kind: "warning", text: result.message ?? MAYBE_SENT });
          setSent(true);
          setOpen(false);
          router.refresh();
        }
        setConfirming(false);
      } catch (error) {
        setConfirming(false);
        if (mayHaveSucceeded(error)) {
          setStatus({ kind: "warning", text: MAYBE_SENT });
          setSent(true);
          setOpen(false);
          router.refresh();
        } else setStatus({ kind: "error", text: error instanceof ApiError ? error.message : MAYBE_SENT });
      }
    });
  }

  const feedback = status ? (
    status.kind === "warning" ? (
      <Notice tone="warning" live>
        {status.text}
      </Notice>
    ) : (
      <FormMessage tone={status.kind === "success" ? "success" : "danger"}>{status.text}</FormMessage>
    )
  ) : null;

  if (!open) {
    return (
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="secondary"
          icon={<CalendarPlus />}
          disabled={sent}
          onClick={() => {
            // Le créneau connu MAINTENANT : la conversation a pu en apporter un autre depuis l'ouverture de la page.
            setForm(startForm);
            setStatus(null);
            setOpen(true);
          }}
        >
          {openLabel}
        </Button>
        {feedback}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div>
        <p className="type-card text-foreground">Nouvelle demande de dérogation</p>
        <p className="type-meta mt-0.5">Au moins une modification, puis le motif.</p>
      </div>

      <div className="flex flex-col divide-y divide-border rounded-[var(--radius-md)] bg-surface-sunken px-4">
        <div className="flex flex-col">
          <Checkbox label="Modifier la date" checked={form.modifierDate} onChange={(e) => setForm((f) => ({ ...f, modifierDate: e.target.checked }))} />
          {form.modifierDate ? (
            <div className="pb-3 pl-[30px]">
              <Input type="date" aria-label="Nouvelle date" value={form.dateDerogation} onChange={(e) => setForm((f) => ({ ...f, dateDerogation: e.target.value }))} className="max-w-xs" />
            </div>
          ) : null}
        </div>
        <div className="flex flex-col">
          <Checkbox label="Modifier l'horaire" checked={form.modifierHoraire} onChange={(e) => setForm((f) => ({ ...f, modifierHoraire: e.target.checked }))} />
          {form.modifierHoraire ? (
            <div className="pb-3 pl-[30px]">
              <Input type="time" aria-label="Nouvel horaire" value={form.horaire} onChange={(e) => setForm((f) => ({ ...f, horaire: e.target.value }))} className="max-w-xs" />
            </div>
          ) : null}
        </div>
        {salles.length > 0 ? (
          <div className="flex flex-col">
            <Checkbox label="Modifier la salle" checked={form.modifierSalle} onChange={(e) => setForm((f) => ({ ...f, modifierSalle: e.target.checked }))} />
            {form.modifierSalle ? (
              <div className="pb-3 pl-[30px]">
                <Select aria-label="Nouvelle salle" value={form.clubVenueId} onChange={(e) => setForm((f) => ({ ...f, clubVenueId: e.target.value }))} className="max-w-sm">
                  <option value="">Choisir le gymnase…</option>
                  {salles.map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {displayName(venue.name)}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
        ) : null}
        <Checkbox
          label="Inverser la rencontre"
          checked={form.inverserRencontre}
          onChange={(e) => setForm((f) => ({ ...f, inverserRencontre: e.target.checked, inverserEquipe: e.target.checked ? false : f.inverserEquipe }))}
        />
        <Checkbox
          label="Inverser seulement les équipes"
          checked={form.inverserEquipe}
          onChange={(e) => setForm((f) => ({ ...f, inverserEquipe: e.target.checked, inverserRencontre: e.target.checked ? false : f.inverserRencontre }))}
        />
      </div>

      <Field label="Motif de la demande" required>
        {(props) => <Textarea {...props} value={form.motif} onChange={(e) => setForm((f) => ({ ...f, motif: e.target.value }))} rows={3} />}
      </Field>

      {!inversionValide ? <FormMessage tone="danger">« Inverser la rencontre » et « Inverser seulement les équipes » sont mutuellement exclusives.</FormMessage> : null}
      {inversionValide && !auMoinsUneModification ? <p className="type-meta">Au moins une modification est nécessaire : date, horaire, salle ou inversion.</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={isPending} disabled={!formValide} onClick={() => setConfirming(true)}>
          Envoyer à la FFBB
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={reset}>
          Annuler
        </Button>
      </div>

      {feedback}
      <ConfirmDialog
        open={confirming}
        title="Envoyer cette demande à la FFBB ?"
        description={`${title ? `${title}. ` : ""}${summary(form, salles)}. Motif : « ${form.motif.trim()} ». Elle part sur FBI et ne pourra pas être annulée ici.`}
        confirmLabel={isPending ? "Envoi à la FFBB…" : "Envoyer à la FFBB"}
        confirmLoading={isPending}
        onConfirm={submit}
        onCancel={() => !isPending && setConfirming(false)}
      />
    </div>
  );
}

/** Ce qui part, relu avant l'envoi : « Nouvelle date : dimanche 17 janvier, nouvel horaire : 11:00 ». */
function summary(form: FormState, venues: { id: string; name: string }[]): string {
  const parts = [
    form.modifierDate ? `nouvelle date : ${longDay(form.dateDerogation)?.toLowerCase() ?? form.dateDerogation}` : null,
    form.modifierHoraire ? `nouvel horaire : ${form.horaire}` : null,
    form.modifierSalle ? `salle : ${displayName(venues.find((v) => v.id === form.clubVenueId)?.name)}` : null,
    form.inverserRencontre ? "rencontre inversée" : null,
    form.inverserEquipe ? "équipes inversées" : null,
  ].filter(Boolean);
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
