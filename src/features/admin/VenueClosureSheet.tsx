"use client";

import { useState } from "react";
import { Field, Input, Select } from "@/components/ui/Field";
import { FormSheet } from "@/components/ui/FormSheet";
import { browserApi } from "@/lib/api/browserClient";
import type { ClubVenueAdminDto, VenueClosureDto, VenueClosurePeriod } from "@/lib/api/members";
import { displayName } from "@/lib/ui/display-name";
import { PERIOD_LABELS } from "./venue-closures";

/** Nouvelle fermeture : journée ou demi-journée, un jour ou une période. `preferred` : gymnase affiché. */
export function VenueClosureSheet({ clubId, venues, preferred, today, onClose, onCreated }: { clubId: string; venues: ClubVenueAdminDto[]; preferred: string | null; today: string; onClose: () => void; onCreated: (closure: VenueClosureDto) => void }) {
  const [first] = useState(() => venues.find((v) => v.id === preferred)?.id ?? venues.find((v) => v.active)?.id ?? venues[0]?.id ?? "");
  const [venueId, setVenueId] = useState(first);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [period, setPeriod] = useState<VenueClosurePeriod>("day");
  const [reason, setReason] = useState("");

  const badEnd = Boolean(startDate && endDate) && endDate < startDate;

  return (
    <FormSheet
      title="Nouvelle fermeture"
      description="Les matchs et les entraînements prévus pendant ce temps seront signalés"
      create
      dirty={Boolean(startDate || endDate || reason.trim()) || venueId !== first || period !== "day"}
      submitLabel="Ajouter"
      failure="Ajout impossible pour le moment."
      problem={() => (!venueId || !startDate ? "Choisissez le gymnase et la date." : badEnd ? "La date de fin est à corriger." : null)}
      onSave={async () => {
        onCreated(await browserApi.members.createVenueClosure(clubId, { clubVenueId: venueId, startDate, endDate: endDate || startDate, period, ...(reason.trim() ? { reason: reason.trim() } : {}) }));
      }}
      onClose={onClose}
    >
      <Field label="Gymnase" required>
        {(props) => (
          <Select {...props} value={venueId} onChange={(e) => setVenueId(e.target.value)}>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {displayName(v.name)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Du" required>
          {(props) => <Input {...props} type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} />}
        </Field>
        <Field label="Au" optional hint="Vide : un seul jour" error={badEnd ? "La fin doit être après le début." : undefined}>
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
        {(props) => <Input {...props} maxLength={200} placeholder="Tournoi de la mairie, travaux" value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
    </FormSheet>
  );
}
