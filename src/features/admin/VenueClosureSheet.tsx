"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueAdminDto, VenueClosureDto, VenueClosurePeriod } from "@/lib/api/members";
import { PERIOD_LABELS } from "./venue-closures";

/** Ajout d'une indisponibilité : journée ou demi-journée, un jour ou une période. */
export function VenueClosureSheet({ clubId, venues, today, onClose, onCreated }: { clubId: string; venues: ClubVenueAdminDto[]; today: string; onClose: () => void; onCreated: (closure: VenueClosureDto) => void }) {
  const formId = useId();
  const [venueId, setVenueId] = useState(venues.find((v) => v.active)?.id ?? venues[0]?.id ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [period, setPeriod] = useState<VenueClosurePeriod>("day");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!venueId || !startDate) return setError("Choisissez le gymnase et la date.");
    const end = endDate || startDate;
    if (end < startDate) return setError("La date de fin doit être après la date de début.");
    setSaving(true);
    setError(null);
    try {
      onCreated(await browserApi.members.createVenueClosure(clubId, { clubVenueId: venueId, startDate, endDate: end, period, ...(reason.trim() ? { reason: reason.trim() } : {}) }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ajout impossible pour le moment.");
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Nouvelle indisponibilité"
      description="Les matchs et entraînements prévus pendant ce temps seront signalés"
      footer={
        <Button type="submit" form={formId} variant="primary" loading={saving} className="w-full">
          Ajouter
        </Button>
      }
    >
      <form id={formId} onSubmit={add} noValidate className="flex flex-col gap-4">
        <Field label="Gymnase" required>
          {(props) => (
            <Select {...props} value={venueId} onChange={(e) => setVenueId(e.target.value)}>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Du" required>
            {(props) => <Input {...props} type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} />}
          </Field>
          <Field label="Au" optional hint="Vide : un seul jour">
            {(props) => <Input {...props} type="date" min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} />}
          </Field>
        </div>
        <Field label="Période" hint="S'applique à chaque jour">
          {(props) => (
            <Select {...props} value={period} onChange={(e) => setPeriod(e.target.value as VenueClosurePeriod)}>
              {(Object.keys(PERIOD_LABELS) as VenueClosurePeriod[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABELS[p]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Motif" optional>
          {(props) => <Input {...props} maxLength={200} placeholder="Ex. tournoi de la mairie, travaux…" value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
      </form>
    </Sheet>
  );
}
