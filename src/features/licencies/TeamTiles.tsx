import { cn } from "@/components/ui/cn";

/** Plusieurs équipes à la fois, en tuiles : noires quand elles sont choisies. Joue en, coache. */
export function TeamTiles({ legend, description, warning, teams, selected, onToggle }: { legend: string; description?: string; /** Ce qui manque, dit sous le titre. */ warning?: string | null; teams: readonly { id: string; label: string; hint?: string }[]; selected: readonly string[]; onToggle: (id: string) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[15px] font-semibold text-foreground">{legend}</legend>
      {description ? <p className="text-reflow mt-0.5 text-sm text-muted">{description}</p> : null}
      {warning ? (
        <p role="status" className="text-reflow mt-0.5 text-sm font-medium text-warning">
          {warning}
        </p>
      ) : null}
      <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
        {teams.map((team) => {
          const on = selected.includes(team.id);
          return (
            <button key={team.id} type="button" aria-pressed={on} onClick={() => onToggle(team.id)} className={cn("flex min-h-[54px] min-w-0 flex-col items-center justify-center rounded-[var(--radius-md)] px-1 text-center leading-tight transition-colors duration-150", on ? "bg-foreground text-surface-raised" : "bg-surface-sunken text-foreground hover:bg-[#dfdfe4]")}>
              <span className="max-w-full break-words text-[15px] font-semibold tracking-[-0.02em]">{team.label}</span>
              {team.hint ? <span className={cn("text-xs", on ? "text-white/80" : "text-muted")}>{team.hint}</span> : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
