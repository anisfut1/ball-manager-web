"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, ChevronRight, Plus, Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { TeamLogo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { joinNames } from "@/features/team-life/reach";
import type { PlatformClubDto } from "@/lib/api/platform";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { useToast } from "@/lib/ui/use-toast";
import { AddClubSheet } from "./AddClubSheet";
import { MaintenanceActions } from "./MaintenanceActions";

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** « FFBB, FBI et e-Marque », « Rien de connecté » */
export function connectedText(club: Pick<PlatformClubDto, "ffbb" | "fbi" | "emarque">): string {
  return joinNames([club.ffbb ? "FFBB" : null, club.fbi ? "FBI" : null, club.emarque ? "e-Marque" : null].filter((name): name is string => name !== null)) || "Rien de connecté";
}

/** Plateforme (plan 38) : les clubs, avec leur recherche et « + », et la maintenance. */
export function PlatformBoard({ clubs }: { clubs: readonly PlatformClubDto[] }) {
  const router = useRouter();
  const view = useSearchParams().get("vue") === "maintenance" ? "maintenance" : "clubs";
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [toast, setToast] = useToast();
  const wanted = plain(query.trim());
  const shown = clubs.filter((club) => plain(`${club.name} ${club.ffbbClubId ?? ""} ${club.slug}`).includes(wanted));

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast message={toast} /> : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <ChoiceSegments
          label="Affichage"
          value={view}
          onChange={(next) => rememberInUrl({ vue: next === "maintenance" ? "maintenance" : null })}
          className="md:w-[18rem]"
          items={[
            { value: "clubs", label: "Clubs" },
            { value: "maintenance", label: "Maintenance" },
          ]}
        />
        {view === "clubs" ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <label className="flex h-[50px] min-w-0 flex-1 items-center gap-3 rounded-full bg-surface-raised px-[18px] md:h-[46px] md:max-w-[22rem]">
              <Search aria-hidden strokeWidth={1.9} className="size-[19px] shrink-0 text-muted" />
              <input type="search" aria-label="Chercher un club" placeholder="Chercher un club" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-subtle" />
            </label>
            <Button variant="primary" className="max-md:size-[50px] max-md:p-0 md:ml-auto" icon={<Plus />} onClick={() => setAdding(true)}>
              <span className="max-md:sr-only">Ajouter un club</span>
            </Button>
          </div>
        ) : null}
      </div>
      {inviteError ? (
        <Notice tone="warning" title="Le club est ajouté, mais l'invitation n'est pas partie" live>
          {inviteError} Ouvrez le club pour nommer son administrateur.
        </Notice>
      ) : null}
      {/* Gardée en place : changer de vue pendant une action ne la fait pas oublier. */}
      <div hidden={view !== "maintenance"}>
        <MaintenanceActions clubs={clubs} />
      </div>
      {view === "maintenance" ? null : shown.length > 0 ? (
        <ul aria-label="Clubs" className="surface-card divide-y divide-border px-5 sm:px-6">
          {shown.map((club) => (
            <li key={club.id}>
              <Link href={`/platform/clubs/${club.id}`} className="focus-ring row-link flex min-h-[72px] items-center gap-4 py-3">
                <TeamLogo name={club.name} size="md" />
                <span className="text-reflow min-w-0 flex-1">
                  <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{club.name}</span>
                  <span className="block text-sm text-muted">{[connectedText(club), club.ffbbClubId ? `code ${club.ffbbClubId}` : null].filter(Boolean).join(", ")}</span>
                </span>
                <StatusBadge size="sm" tone={club.status === "active" ? "success" : "warning"}>
                  {club.status === "active" ? "Actif" : "Suspendu"}
                </StatusBadge>
                <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      ) : clubs.length > 0 ? (
        <EmptyState compact icon={<Search />} title="Aucun club à ce nom" action={<Button onClick={() => setQuery("")}>Tout afficher</Button>} />
      ) : (
        <EmptyState icon={<Building2 />} title="Aucun club pour l'instant" description="Le premier s'ajoute avec « + »." />
      )}
      {adding ? (
        <AddClubSheet
          onClose={() => setAdding(false)}
          onAdded={({ name, slug, inviteError: failed, invited }) => {
            setAdding(false);
            setInviteError(failed);
            setToast(`${name} ajouté, sa page : /public/${slug}${invited && !failed ? `. Invitation envoyée à ${invited}` : ""}`);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
