"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar, FilterGroup } from "@/components/ui/FilterBar";
import { TeamGrid } from "@/features/teams/TeamGrid";
import { teamsLabel, type TeamChoice } from "@/features/teams/team-groups";
import { buildFilterHref, SIDE_OPTIONS, type MatchFiltersState, type PeriodCounts, type SideFilter } from "./match-filters";
import { useMyTeams } from "./useMyTeams";

const matchs = (n: number) => (n === 0 ? "aucun" : `${n} match${n > 1 ? "s" : ""}`);
const SIDE_KEY = { all: "all", home: "home", away: "away" } as const satisfies Record<SideFilter, keyof PeriodCounts>;

interface MatchFilterProps {
  basePath: string;
  filters: MatchFiltersState;
  teams: TeamChoice[];
  counts: { total: PeriodCounts; byTeam: Record<string, PeriodCounts> };
}

/** Espace public : les équipes de la personne reconnue en tête du panneau. */
export function PublicMatchFilterPanel({ clubSlug, ...props }: MatchFilterProps & { clubSlug: string }) {
  return <MatchFilterPanel {...props} mine={useMyTeams(clubSlug)} />;
}

/** Filtre de la page Matchs : lieu et équipes, plusieurs à la fois. Rien ne change dans la page avant « Voir ». */
export function MatchFilterPanel({ basePath, filters, teams, counts, mine = [] }: MatchFilterProps & { mine?: string[] }) {
  const known = filters.teams.filter((id) => teams.some((t) => t.id === id));
  const side = SIDE_OPTIONS.find((o) => o.value === filters.side)!;
  const label = teamsLabel(teams, known) + (filters.side === "all" ? "" : `, ${side.label.toLowerCase()}`);
  const filtered = known.length > 0 || filters.side !== "all";
  return (
    <FilterBar label={label} resetHref={filtered ? buildFilterHref(basePath, filters, { teams: [], side: "all" }) : null}>
      {(close) => <Panel key={`${filters.side}:${known.join()}`} {...{ basePath, filters, teams, counts, mine, close }} initial={known} />}
    </FilterBar>
  );
}

function Panel({ basePath, filters, teams, counts, mine, initial, close }: MatchFilterProps & { mine: string[]; initial: string[]; close: () => void }) {
  const router = useRouter();
  const [side, setSide] = useState<SideFilter>(filters.side);
  const [selected, setSelected] = useState(initial);
  const key = SIDE_KEY[side];
  const total = selected.length === 0 ? counts.total[key] : selected.reduce((sum, id) => sum + (counts.byTeam[id]?.[key] ?? 0), 0);
  const toggle = (id: string) => setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  const show = () => {
    close();
    router.push(buildFilterHref(basePath, filters, { side, teams: selected }), { scroll: false });
  };
  return (
    <div className="flex flex-col gap-5">
      <FilterGroup title="Lieu">
        <ChoiceSegments label="Lieu" value={side} onChange={setSide} items={SIDE_OPTIONS.map((o) => (o.value === "all" ? { ...o, label: "Tous" } : o))} />
      </FilterGroup>
      <TeamGrid
        mine={mine}
        selected={selected}
        onToggle={toggle}
        teams={teams.map((team) => {
          const n = counts.byTeam[team.id]?.[key] ?? 0;
          return { ...team, hint: matchs(n), empty: n === 0 };
        })}
      />
      <Button variant="primary" size="lg" onClick={show} className="sticky bottom-0 mt-1 w-full">
        {total === 0 ? "Voir (aucun match)" : `Voir ${matchs(total)}`}
      </Button>
    </div>
  );
}
