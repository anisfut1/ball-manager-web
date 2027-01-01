import type { TeamDto } from "@/lib/api/clubs";
import { coachedTeamNames, isCoachWithoutTeam, type PublicRoles } from "./public-roles";

/** « Coach U13 F, Coordinateur ». Un coach sans équipe se signale à part : il est à corriger. */
export function roleWords(roles: PublicRoles, teams: readonly TeamDto[]): string[] {
  const coached = coachedTeamNames(roles, teams);
  return [roles.publicCoach && !isCoachWithoutTeam(roles, teams) ? `Coach ${coached.join(", ")}` : null, roles.publicCoordinator ? "Coordinateur" : null, roles.publicAdmin ? "Admin" : null].filter((word): word is string => word !== null);
}
