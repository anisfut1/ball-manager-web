import { Checkbox, Field, Select } from "@/components/ui/Field";
import type { TeamDto } from "@/lib/api/clubs";
import { normalizedTeams, playerTeamIds, type PlayerTeams } from "./player-teams";
import { sortedTeams } from "./roster-groups";

/** Équipes où la personne joue : autant que nécessaire. La principale ne se choisit que s'il y en a plusieurs. */
export function PlayerTeamsField({ value, onChange, teams }: { value: PlayerTeams; onChange: (next: PlayerTeams) => void; teams: TeamDto[] }) {
  const options = sortedTeams(teams);
  const chosen = playerTeamIds(value);
  const main = options.filter((t) => chosen.includes(t.id));
  const toggle = (id: string, on: boolean) => onChange(on ? normalizedTeams(value.teamId, [...value.extraTeamIds, id]) : normalizedTeams(value.teamId === id ? null : value.teamId, value.extraTeamIds.filter((t) => t !== id)));
  return (
    <div className="mb-4 flex flex-col gap-3">
      <fieldset className="rounded-[var(--radius-md)] border border-border px-3 py-2">
        <legend className="px-1 text-[13px] font-medium text-foreground">Joue dans</legend>
        <p className="type-meta">Reçoit les entraînements, les matchs, les convocations et les sondages de chaque équipe cochée.</p>
        <div className="grid grid-cols-2 gap-x-4">
          {options.map((t) => (
            <Checkbox key={t.id} label={t.label} checked={chosen.includes(t.id)} onChange={(e) => toggle(t.id, e.target.checked)} />
          ))}
        </div>
      </fieldset>
      {main.length > 1 ? (
        <Field label="Équipe principale" hint="Sa catégorie sert pour les sondages par catégorie.">
          {(props) => (
            <Select {...props} value={value.teamId ?? ""} onChange={(e) => onChange(normalizedTeams(e.target.value, chosen))}>
              {main.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
    </div>
  );
}
