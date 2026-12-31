"use client";

import { FilterGroup } from "@/components/ui/FilterBar";
import { cn } from "@/components/ui/cn";
import { teamGroups, type TeamChoice } from "./team-groups";

export interface TeamTile extends TeamChoice {
  /** Écrit sous le nom : « 2 matchs », « aucun ». */
  hint?: string;
  /** Rien à montrer pour elle : pâle, mais sélectionnable. */
  empty?: boolean;
}

/** Toutes les équipes en grille, d'un coup d'œil : rien ne glisse sur le côté. */
export function TeamGrid({ teams, mine, selected, onToggle }: { teams: readonly TeamTile[]; mine?: readonly string[]; selected: readonly string[]; onToggle: (id: string) => void }) {
  return (
    <>
      {teamGroups(teams, mine).map((group) => (
        <FilterGroup key={group.title} title={group.title}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">
            {group.teams.map((team) => {
              const on = selected.includes(team.id);
              return (
                <button key={team.id} type="button" aria-pressed={on} onClick={() => onToggle(team.id)} className={cn("flex min-h-[54px] min-w-0 flex-col items-center justify-center rounded-[var(--radius-md)] px-1 text-center leading-tight transition-colors duration-150", on ? "bg-foreground text-surface-raised" : "bg-surface-sunken text-foreground hover:bg-[#dfdfe4]")}>
                  <span className={cn("max-w-full break-words text-[15px] font-semibold tracking-[-0.02em]", team.empty && !on && "text-subtle")}>{team.label}</span>
                  {team.hint ? <span className={cn("text-xs", on ? "text-white/80" : "text-subtle")}>{team.hint}</span> : null}
                </button>
              );
            })}
          </div>
        </FilterGroup>
      ))}
    </>
  );
}
