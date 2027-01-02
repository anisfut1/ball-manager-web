import { Field, Select } from "@/components/ui/Field";
import type { TeamDto } from "@/lib/api/clubs";
import { normalizedTeams, playerTeamIds, type PlayerTeams } from "./player-teams";
import { sortedTeams } from "./roster-groups";
import { TeamTiles } from "./TeamTiles";

/** Équipes où la personne joue : autant que nécessaire. La principale ne se choisit que s'il y en a plusieurs. */
export function PlayerTeamsField({ value, onChange, teams }: { value: PlayerTeams; onChange: (next: PlayerTeams) => void; teams: TeamDto[] }) {
  const options = sortedTeams(teams);
  const chosen = playerTeamIds(value);
  const main = options.filter((t) => chosen.includes(t.id));
  const toggle = (id: string) => onChange(chosen.includes(id) ? normalizedTeams(value.teamId === id ? null : value.teamId, value.extraTeamIds.filter((t) => t !== id)) : normalizedTeams(value.teamId, [...value.extraTeamIds, id]));
  return (
    <div className="flex flex-col gap-4">
      <TeamTiles
        legend="Joue en"
        description="Reçoit les entraînements, les matchs, les convocations et les sondages de chaque équipe choisie."
        teams={options.map((t) => ({ ...t, hint: chosen.length > 1 && chosen.includes(t.id) ? (t.id === value.teamId ? "principale" : "aussi") : undefined }))}
        selected={chosen}
        onToggle={toggle}
      />
      {main.length > 1 ? (
        <Field label="Équipe principale" hint="Sa catégorie sert pour les sondages par catégorie">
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
