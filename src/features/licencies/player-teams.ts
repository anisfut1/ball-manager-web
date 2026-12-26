import { teamDisplayName } from "@/features/team-life/labels";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";

/** Équipes où une personne joue : la principale (`teamId`) et les autres. Mêmes règles que l'API (`licencies/player-teams.ts`). */
export type PlayerTeams = Pick<LicencieDto, "teamId" | "extraTeamIds">;

export const playerTeamIds = ({ teamId, extraTeamIds }: PlayerTeams): string[] => [...new Set([teamId, ...extraTeamIds].filter((id): id is string => id !== null))];

/** Jamais la principale en double ; sans principale, la première autre équipe la remplace. */
export function normalizedTeams(teamId: string | null, extraTeamIds: readonly string[]): PlayerTeams {
  const [main = null, ...extra] = playerTeamIds({ teamId, extraTeamIds: [...extraTeamIds] });
  return { teamId: main, extraTeamIds: extra };
}

/** Noms affichés, la principale d'abord ; une équipe absente de la liste du club est ignorée. */
export function playerTeamNames(person: PlayerTeams, teams: readonly TeamDto[], except: string | null = null): string[] {
  return playerTeamIds(person).flatMap((id) => {
    const team = id === except ? undefined : teams.find((t) => t.id === id);
    return team ? [teamDisplayName(team)] : [];
  });
}

/**
 * Glisser une personne de l'équipe `from` vers `to`. Depuis son équipe principale (ou « Sans équipe ») : `to` devient la
 * principale. Depuis une autre équipe : `to` la remplace. `null` : rien à changer.
 */
export function movedTeams(person: PlayerTeams, from: string | null, to: string | null): PlayerTeams | null {
  if (from === to) return null;
  if (from === null || from === person.teamId || !person.extraTeamIds.includes(from)) return person.teamId === to ? null : normalizedTeams(to, person.extraTeamIds);
  const others = person.extraTeamIds.filter((id) => id !== from);
  return normalizedTeams(person.teamId, to === null ? others : [...others, to]);
}
