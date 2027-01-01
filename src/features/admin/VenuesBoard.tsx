"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CloudOff, Plus } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import type { ClubVenueAdminDto, VenueClosureDto } from "@/lib/api/members";
import { todayInTimezone } from "@/lib/timezone";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { useToast } from "@/lib/ui/use-toast";
import { VenueClosures } from "./VenueClosures";
import { VenueClosureSheet } from "./VenueClosureSheet";
import { VenuesList } from "./VenuesList";

const ALL = "";

/** Gymnases du club (plan 38) : les jours où ils sont fermés, et ceux proposés aux dérogations. `null` : lecture en panne. */
export function VenuesBoard({ clubId, clubSlug, timeZone, venues: readVenues, closures: readClosures }: { clubId: string; clubSlug: string; timeZone: string; venues: ClubVenueAdminDto[] | null; closures: VenueClosureDto[] | null }) {
  // Après chaque écriture : Next garde la page 30 s, et l'ancienne reviendrait avec « Retour ».
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [venues, setVenues] = useState(readVenues);
  const [closures, setClosures] = useState(readClosures);
  // Page relue (« Réessayer ») : ce qui vient d'être lu remplace ce qu'on montrait.
  const [read, setRead] = useState({ readVenues, readClosures });
  if (read.readVenues !== readVenues || read.readClosures !== readClosures) {
    setRead({ readVenues, readClosures });
    setVenues(readVenues);
    setClosures(readClosures);
  }
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useToast();
  const view = params.get("vue") === "gymnases" ? "venues" : "closures";

  // Gymnases du club, et ceux d'une fermeture passée à un autre nom : le filtre ne cache jamais une fermeture.
  const names = new Map([...(venues ?? []).map((v) => [v.id, displayName(v.name)] as const), ...(closures ?? []).map((c) => [c.clubVenueId, displayName(c.venueName)] as const)]);
  const asked = params.get("gymnase") ?? ALL;
  const venue = names.has(asked) ? asked : ALL;
  const count = (id: string) => (closures ?? []).filter((c) => id === ALL || c.clubVenueId === id).length;
  const options = [{ value: ALL, label: "Tous les gymnases", count: count(ALL) }, ...[...names].map(([value, label]) => ({ value, label, count: count(value) }))];

  function created(closure: VenueClosureDto) {
    setAdding(false);
    // Liste illisible : une fermeture seule passerait pour la liste complète.
    setClosures((list) => list && [...list, closure].sort((a, b) => a.startDate.localeCompare(b.startDate)));
    // Ajoutée pour un autre gymnase que celui affiché : on la montre.
    if (venue !== ALL && venue !== closure.clubVenueId) rememberInUrl({ gymnase: null });
    router.refresh();
    setToast(closure.conflicts.length ? `Fermeture ajoutée, ${closure.conflicts.length} à déplacer` : "Fermeture ajoutée, rien à déplacer");
  }

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast message={toast} /> : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <ChoiceSegments
          label="Affichage"
          value={view}
          onChange={(next) => rememberInUrl({ vue: next === "venues" ? "gymnases" : null })}
          className="md:w-[18rem]"
          items={[
            { value: "closures", label: "Fermetures" },
            { value: "venues", label: "Gymnases" },
          ]}
        />
        {view === "closures" && names.size > 0 ? (
          <FilterBar
            label={options.find((option) => option.value === venue)!.label}
            resetHref={venue === ALL ? null : pathname}
            add={
              venues?.length ? (
                <IconButton label="Nouvelle fermeture" variant="primary" size="lg" onClick={() => setAdding(true)}>
                  <Plus />
                </IconButton>
              ) : null
            }
          >
            {(close) => <FilterOptions label="Gymnase" value={venue} options={options} onDone={close} onChange={(value) => rememberInUrl({ gymnase: value || null })} />}
          </FilterBar>
        ) : null}
      </div>
      {view === "venues" ? (
        venues ? (
          <VenuesList
            clubId={clubId}
            venues={venues}
            onChanged={(updated) => {
              setVenues((list) => list?.map((v) => (v.id === updated.id ? updated : v)) ?? null);
              router.refresh();
              setToast(`${displayName(updated.name)} : ${updated.active ? "proposé" : "plus proposé"} pour les dérogations`);
            }}
          />
        ) : <Unreadable title="Gymnases indisponibles" />
      ) : closures ? (
        <VenueClosures
          clubId={clubId}
          clubSlug={clubSlug}
          timeZone={timeZone}
          filtered={venue !== ALL}
          closures={closures.filter((closure) => venue === ALL || closure.clubVenueId === venue)}
          onDeleted={(closure) => {
            setClosures((list) => list?.filter((c) => c.id !== closure.id) ?? null);
            router.refresh();
            setToast("Fermeture supprimée");
          }}
        />
      ) : (
        <Unreadable title="Fermetures indisponibles" />
      )}
      {adding && venues ? <VenueClosureSheet clubId={clubId} venues={venues} preferred={venue || null} today={todayInTimezone(timeZone)} onClose={() => setAdding(false)} onCreated={created} /> : null}
    </div>
  );
}

function Unreadable({ title }: { title: string }) {
  return <EmptyState compact icon={<CloudOff />} title={title} description="Réessayez dans un instant." action={<RetryButton />} />;
}
