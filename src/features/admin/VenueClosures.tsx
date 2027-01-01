"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarOff, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { VenueClosureDto } from "@/lib/api/members";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { closureDates, PERIOD_LABELS } from "./venue-closures";

const when = (iso: string, timeZone: string) => new Date(iso).toLocaleString("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).replace(" à ", ", ");

/** Jours où un gymnase est fermé, avec les matchs à domicile et les entraînements à déplacer. */
export function VenueClosures({ clubId, clubSlug, timeZone, closures, filtered, onDeleted }: { /** Un seul gymnase est affiché. */ filtered: boolean; clubId: string; clubSlug: string; timeZone: string; closures: readonly VenueClosureDto[]; onDeleted: (closure: VenueClosureDto) => void }) {
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function remove(closure: VenueClosureDto) {
    const ok = await confirm({ title: "Supprimer la fermeture ?", description: `${displayName(closure.venueName)}, ${closureDates(closure.startDate, closure.endDate)}. Les matchs et les entraînements de ces jours ne seront plus signalés.`, confirmLabel: "Supprimer la fermeture", destructive: true });
    if (!ok) return;
    setError(null);
    setDeleting(closure.id);
    try {
      await browserApi.members.deleteVenueClosure(clubId, closure.id);
      onDeleted(closure);
    } catch (err) {
      // Déjà supprimée ailleurs : le résultat voulu est là.
      if (err instanceof ApiError && err.isNotFound) return onDeleted(closure);
      setError(err instanceof ApiError ? err.message : "Suppression impossible pour le moment.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {confirmDialog}
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      {closures.length === 0 ? (
        filtered ? (
          <EmptyState compact icon={<CalendarOff />} title="Aucune fermeture à venir pour ce gymnase" action={<Button onClick={() => rememberInUrl({ gymnase: null })}>Tout afficher</Button>} />
        ) : (
          <EmptyState compact icon={<CalendarOff />} title="Aucune fermeture à venir" description="Ajoutez les jours où un gymnase est fermé : les matchs à domicile et les entraînements à déplacer s'affichent ici." />
        )
      ) : (
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {closures.map((closure) => (
            <li key={closure.id} aria-label={displayName(closure.venueName)} className="surface-card flex flex-col p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="text-reflow min-w-0">
                  <h2 className="text-[19px] font-semibold leading-snug tracking-[-0.03em] text-foreground">{displayName(closure.venueName)}</h2>
                  <p className="text-[15px] text-muted first-letter:uppercase">
                    {closureDates(closure.startDate, closure.endDate)}, {PERIOD_LABELS[closure.period].toLowerCase()}
                  </p>
                  {closure.reason ? <p className="mt-1 text-[15px] text-foreground">{closure.reason}</p> : null}
                </div>
                <StatusBadge size="sm" tone={closure.conflicts.length ? "danger" : "success"}>
                  {closure.conflicts.length ? `${closure.conflicts.length} à déplacer` : "Rien à déplacer"}
                </StatusBadge>
              </div>
              {closure.conflicts.length ? (
                <ul aria-label="À déplacer" className="mt-3 divide-y divide-border border-t border-border">
                  {[...closure.conflicts]
                    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                    .map((conflict) => (
                      <li key={`${conflict.kind}:${conflict.id}`}>
                        <Link href={conflict.kind === "MATCH" ? `/c/${clubSlug}/matchs/${conflict.id}` : `/c/${clubSlug}/entrainements`} className="focus-ring row-link flex min-h-14 items-center gap-3 py-2.5">
                          <span className="text-reflow min-w-0 flex-1">
                            <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{conflict.kind === "MATCH" ? `${conflict.teamName ?? "Match"}${conflict.opponentName ? ` contre ${displayName(conflict.opponentName)}` : ""}` : `Entraînement ${conflict.teamName ?? ""}`.trim()}</span>
                            <span className="block text-sm text-muted first-letter:uppercase">{when(conflict.startsAt, timeZone)}</span>
                          </span>
                          <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
                        </Link>
                      </li>
                    ))}
                </ul>
              ) : null}
              <button type="button" className="focus-ring -mb-2 mt-2 min-h-11 self-start rounded-full text-[15px] font-semibold text-danger underline-offset-4 hover:underline disabled:opacity-50" aria-busy={deleting === closure.id || undefined} disabled={deleting !== null} onClick={() => void remove(closure)} aria-label={`Supprimer la fermeture, ${displayName(closure.venueName)}, ${closureDates(closure.startDate, closure.endDate)}`}>
                {deleting === closure.id ? "Suppression…" : "Supprimer la fermeture"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="type-meta px-1">Les matchs à déplacer sont aussi dans Anomalies.</p>
    </div>
  );
}
