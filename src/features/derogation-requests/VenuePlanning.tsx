"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Mark } from "@/components/ui/Mark";
import type { CandidateSlotDto, DerogationAvailabilityDto } from "@/lib/api/derogationRequests";
import { displayName } from "@/lib/ui/display-name";
import { refusal, slotRows } from "./slot-rows";

export interface SlotSelection {
  venueId: string | null;
  venueName: string | null;
  startAt: string;
  endAt: string;
  localStart: string;
  localEnd: string;
  warnings: CandidateSlotDto["warnings"];
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/**
 * Planning des gymnases (retour du club, 2026-10-01 : comprendre « en quelques secondes » les matchs prévus, les trous et le
 * gymnase). Une liste d'heures par gymnase : un seul à la fois sur téléphone, côte à côte sur ordinateur. Toutes les heures
 * viennent de l'API, déjà dans le fuseau du club.
 */
export function VenuePlanning({ availability, selected, onSelect, localTime }: { availability: DerogationAvailabilityDto; selected: SlotSelection | null; onSelect: (selection: SlotSelection) => void; localTime: (iso: string) => string }) {
  const [all, setAll] = useState(false);
  const free = (lane: DerogationAvailabilityDto["venues"][number]) => lane.candidateStartTimes.filter((c) => c.available).length;
  const [venueId, setVenueId] = useState(() => selected?.venueId ?? (availability.venues.find((v) => free(v) > 0) ?? availability.venues[0])?.venue.id ?? "");
  const lanes = availability.venues.map((lane) => ({ lane, ...slotRows(lane, { all, selected: selected?.venueId === lane.venue.id ? selected.startAt : null, localTime }) }));
  const several = lanes.length > 1;

  return (
    <div className="flex flex-col gap-3">
      {several ? (
        <Field label="Gymnase" className="md:hidden">
          {(props) => (
            <Select {...props} value={venueId} onChange={(e) => setVenueId(e.target.value)}>
              {availability.venues.map((lane) => (
                <option key={lane.venue.id} value={lane.venue.id}>
                  {displayName(lane.venue.name)} ({free(lane) ? plural(free(lane), "créneau libre", "créneaux libres") : "complet"})
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
      <div className={cn("grid grid-cols-1 gap-4", several && "md:grid-cols-2 md:items-start")}>
        {lanes.map(({ lane, rows }) => (
          <section key={lane.venue.id} aria-label={displayName(lane.venue.name)} className={cn("surface-card px-5", lane.venue.id !== venueId && "max-md:hidden")}>
            <header className={cn("text-reflow border-b border-border py-4", several && "max-md:hidden")}>
              <h3 className="text-[17px] font-semibold tracking-[-0.025em] text-foreground">{displayName(lane.venue.name)}</h3>
              <p className="text-sm text-muted">
                {lane.existingMatches.length ? plural(lane.existingMatches.length, "match", "matchs") : "Aucun match"}, {free(lane) ? plural(free(lane), "créneau libre", "créneaux libres") : "aucun créneau libre"}
              </p>
            </header>
            {rows.length === 0 ? <p className="py-4 text-[15px] text-muted">Aucun créneau ce jour-là</p> : null}
            <ul role="radiogroup" aria-label={`Heures, ${displayName(lane.venue.name)}`} className="divide-y divide-border">
              {rows.map((row) =>
                row.kind === "busy" ? (
                  <li key={row.key} className="flex min-h-[52px] items-center gap-4 py-2 text-[15px] text-muted">
                    <span className="type-numeric w-12 shrink-0">{row.time}</span>
                    <span className="text-reflow min-w-0 flex-1">{row.text}</span>
                  </li>
                ) : (
                  <li key={row.key}>
                    <label className="flex min-h-[52px] cursor-pointer items-center gap-4 py-2">
                      <span className="type-numeric w-12 shrink-0 text-base font-semibold text-foreground">{row.time}</span>
                      <span className="text-reflow min-w-0 flex-1">
                        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{row.text}</span>
                        {row.pending ? <span className="block text-sm text-warning">{row.pending}</span> : null}
                      </span>
                      <input
                        type="radio"
                        name={`creneau-${lane.venue.id}`}
                        className="peer sr-only"
                        checked={selected?.venueId === lane.venue.id && selected.startAt === row.slot.startAt}
                        onChange={() => onSelect({ venueId: lane.venue.id, venueName: lane.venue.name, startAt: row.slot.startAt, endAt: row.slot.endAt, localStart: row.slot.localStart, localEnd: row.slot.localEnd, warnings: row.slot.warnings })}
                      />
                      <Mark checked={selected?.venueId === lane.venue.id && selected.startAt === row.slot.startAt} />
                    </label>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
      {all || lanes.some((l) => l.hidden > 0) ? (
        <Button variant="ghost" className="self-center" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Heures pleines seulement" : "Voir les demi-heures"}
        </Button>
      ) : null}
    </div>
  );
}

/** Match à l'extérieur : liste d'heures (seul compte un autre match de l'équipe). */
export function AwaySlots({ slots, selected, onSelect, localTime }: { slots: CandidateSlotDto[]; selected: SlotSelection | null; onSelect: (s: SlotSelection) => void; localTime: (iso: string) => string }) {
  const reasons = [...new Set(slots.filter((s) => !s.available).map((s) => refusal(s, localTime)))];
  return (
    <div className="flex flex-col gap-2.5">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {slots.map((slot) => {
          const on = selected?.startAt === slot.startAt;
          return (
            <li key={slot.startAt}>
              <button
                type="button"
                disabled={!slot.available}
                aria-label={slot.available ? slot.localStart : `${slot.localStart}, ${refusal(slot, localTime)}`}
                aria-pressed={on}
                onClick={() => onSelect({ venueId: null, venueName: null, startAt: slot.startAt, endAt: slot.endAt, localStart: slot.localStart, localEnd: slot.localEnd, warnings: [] })}
                className={cn("type-numeric min-h-[50px] w-full rounded-[var(--radius-md)] text-base font-semibold transition-colors disabled:text-subtle disabled:line-through", on ? "bg-foreground text-surface-raised" : "bg-surface-raised text-foreground enabled:hover:bg-surface-hover")}
              >
                {slot.localStart}
              </button>
            </li>
          );
        })}
      </ul>
      {reasons.map((reason) => (
        <p key={reason} className="px-1 text-sm text-muted">
          {reason}
        </p>
      ))}
    </div>
  );
}
