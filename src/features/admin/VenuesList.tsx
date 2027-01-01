"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { Switch } from "@/components/ui/Switch";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueAdminDto } from "@/lib/api/members";
import { displayName } from "@/lib/ui/display-name";

/** Gymnases du club : allumé, le gymnase est proposé dans le planning des demandes de dérogation. */
export function VenuesList({ clubId, venues, onChanged }: { clubId: string; venues: readonly ClubVenueAdminDto[]; onChanged: (venue: ClubVenueAdminDto) => void }) {
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function toggle(venue: ClubVenueAdminDto, active: boolean) {
    setError(null);
    setSaving((ids) => new Set(ids).add(venue.id));
    try {
      onChanged(await browserApi.members.updateVenue(clubId, venue.id, { active }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Modification impossible pour le moment.");
    } finally {
      setSaving((ids) => new Set([...ids].filter((id) => id !== venue.id)));
    }
  }

  if (venues.length === 0) return <EmptyState compact icon={<MapPin />} title="Aucun gymnase" description="Ils apparaissent avec les matchs à domicile publiés par la FFBB." />;
  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      <p className="type-meta px-1">Allumé : proposé pour les demandes de dérogation</p>
      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        {venues.map((venue) => (
          <li key={venue.id} className="py-2.5">
            <Switch checked={venue.active} disabled={saving.has(venue.id)} onChange={(next) => void toggle(venue, next)} label={displayName(venue.name)} description={venue.address ?? undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}
