"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarOff, CheckCircle2, Dumbbell, Plus, Trash2, Trophy } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { FormMessage } from "@/components/ui/Field";
import { useConfirm } from "@/components/ui/Dialog";
import { SectionHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueAdminDto, VenueClosureDto } from "@/lib/api/members";
import { todayInTimezone } from "@/lib/timezone";
import { closureDates, PERIOD_LABELS } from "./venue-closures";
import { VenueClosureSheet } from "./VenueClosureSheet";

function conflictWhen(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString("fr-FR", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * Indisponibilités des gymnases (demande du club, 2026-10-22) : journée,
 * matin ou après-midi, sur une période, avec les matchs à domicile et
 * entraînements à déplacer.
 */
export function VenueClosuresManager({ clubId, clubSlug, timeZone, venues, initialClosures }: { clubId: string; clubSlug: string; timeZone: string; venues: ClubVenueAdminDto[]; initialClosures: VenueClosureDto[] }) {
  const [closures, setClosures] = useState(initialClosures);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  function created(closure: VenueClosureDto) {
    setAdding(false);
    setClosures((list) => [...list, closure].sort((a, b) => a.startDate.localeCompare(b.startDate)));
    const count = closure.conflicts.length;
    setMessage({ tone: "success", text: count ? `Indisponibilité ajoutée : ${count} à déplacer.` : "Indisponibilité ajoutée, rien à déplacer." });
  }

  async function remove(closure: VenueClosureDto) {
    const ok = await confirm({ title: "Supprimer cette indisponibilité ?", description: `${closure.venueName}, ${closureDates(closure.startDate, closure.endDate)} (${PERIOD_LABELS[closure.period].toLowerCase()}).`, confirmLabel: "Supprimer", destructive: true });
    if (!ok) return;
    setMessage(null);
    try {
      await browserApi.members.deleteVenueClosure(clubId, closure.id);
      setClosures((list) => list.filter((c) => c.id !== closure.id));
    } catch (err) {
      setMessage({ tone: "danger", text: err instanceof ApiError ? err.message : "Suppression impossible pour le moment." });
    }
  }

  return (
    <section className="flex flex-col gap-3">
      {confirmDialog}
      <SectionHeader
        title="Indisponibilités"
        description="Les jours où un gymnase est fermé. Les matchs à domicile et entraînements prévus pendant ce temps sont signalés ici, et dans Anomalies pour les matchs."
        action={
          venues.length > 0 ? (
            <Button variant="primary" size="sm" icon={<Plus />} onClick={() => setAdding(true)} aria-label="Ajouter une indisponibilité">
              Ajouter
            </Button>
          ) : null
        }
      />
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      {closures.length === 0 ? (
        <EmptyState compact icon={<CalendarOff />} title="Aucune indisponibilité à venir" />
      ) : (
        <ul className="surface-card divide-y divide-border overflow-hidden">
          {closures.map((closure) => (
            <li key={closure.id} className="flex flex-col gap-2 px-4 py-3 sm:px-5">
              <div className="flex items-start gap-3">
                <CalendarOff aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-text" />
                <div className="text-reflow min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{closure.venueName}</p>
                  <p className="type-meta first-letter:uppercase">
                    {closureDates(closure.startDate, closure.endDate)}, {PERIOD_LABELS[closure.period].toLowerCase()}
                    {closure.reason ? ` · ${closure.reason}` : ""}
                  </p>
                </div>
                {closure.conflicts.length ? (
                  <StatusBadge tone="danger" icon={<AlertTriangle />} size="sm">
                    {closure.conflicts.length} à déplacer
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="success" icon={<CheckCircle2 />} size="sm">
                    Aucun conflit
                  </StatusBadge>
                )}
                <IconButton label={`Supprimer l'indisponibilité de ${closure.venueName}`} variant="danger-ghost" size="sm" onClick={() => remove(closure)}>
                  <Trash2 />
                </IconButton>
              </div>
              {closure.conflicts.length ? (
                <ul className="flex flex-col gap-1.5 rounded-md bg-danger-soft px-3 py-2.5 sm:ml-7">
                  {[...closure.conflicts]
                    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                    .map((conflict) => (
                      <li key={`${conflict.kind}:${conflict.id}`} className="flex flex-wrap items-center gap-x-2 text-[13px]">
                        {conflict.kind === "MATCH" ? <Trophy aria-hidden className="size-3.5 shrink-0 text-danger" /> : <Dumbbell aria-hidden className="size-3.5 shrink-0 text-danger" />}
                        <span className="tabular-nums text-muted first-letter:uppercase">{conflictWhen(conflict.startsAt, timeZone)}</span>
                        <Link href={conflict.kind === "MATCH" ? `/c/${clubSlug}/matchs/${conflict.id}` : `/c/${clubSlug}/entrainements`} className="font-medium text-foreground underline-offset-2 hover:underline">
                          {conflict.kind === "MATCH" ? `Match ${conflict.teamName ?? ""}${conflict.opponentName ? ` contre ${conflict.opponentName}` : ""}` : `Entraînement ${conflict.teamName ?? ""}`}
                        </Link>
                      </li>
                    ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {adding ? <VenueClosureSheet clubId={clubId} venues={venues} today={todayInTimezone(timeZone)} onClose={() => setAdding(false)} onCreated={created} /> : null}
    </section>
  );
}
