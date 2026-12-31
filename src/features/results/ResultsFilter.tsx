"use client";

import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { FilterBar, FilterGroup } from "@/components/ui/FilterBar";
import { TeamGrid } from "@/features/teams/TeamGrid";
import type { TeamChoice } from "@/features/teams/team-groups";

/** Filtre de la page Résultats : une équipe, ou les coupes. Un seul choix : la page s'ouvre dès qu'on touche. */
export function ResultsFilter({ basePath, teams, selected, cups }: { basePath: string; teams: TeamChoice[]; /** Clé de l'équipe, ou de `cups`. */ selected: string | null; cups: { key: string } | null }) {
  const router = useRouter();
  const cupsOpen = cups !== null && selected === cups.key;
  const label = cupsOpen ? "Coupes" : (teams.find((t) => t.id === selected)?.label ?? "Toutes les équipes");
  return (
    <FilterBar label={label} resetHref={selected ? basePath : null}>
      {(close) => (
        <div className="flex flex-col gap-5">
          <TeamGrid
            teams={teams}
            selected={selected && !cupsOpen ? [selected] : []}
            onToggle={(id) => {
              close();
              router.push(id === selected ? basePath : `${basePath}?equipe=${id}`, { scroll: false });
            }}
          />
          {cups ? (
            <FilterGroup title="Compétitions">
              <ButtonLink href={`${basePath}?equipe=${cups.key}`} scroll={false} onClick={close} variant={cupsOpen ? "primary" : "secondary"} className="self-start">
                Coupes
              </ButtonLink>
            </FilterGroup>
          ) : null}
        </div>
      )}
    </FilterBar>
  );
}
