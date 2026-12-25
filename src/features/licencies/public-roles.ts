import type { LicencieDto } from "@/lib/api/licencies";
import type { TeamDto } from "@/lib/api/clubs";
import { teamDisplayName } from "@/features/team-life/labels";

/** Rôles d'une personne dans l'espace public et l'app (lien personnel ou compte), posés par un admin du club. */
export type PublicRoles = Pick<LicencieDto, "publicCoach" | "publicCoordinator" | "publicAdmin" | "coachedTeamIds">;

export const rolesOf = ({ publicCoach, publicCoordinator, publicAdmin, coachedTeamIds }: PublicRoles): PublicRoles => ({ publicCoach, publicCoordinator, publicAdmin, coachedTeamIds });

/** Noms affichés des équipes coachées ; une équipe absente de la liste du club n'est pas comptée. */
export function coachedTeamNames(roles: PublicRoles, teams: readonly TeamDto[]): string[] {
  return teams.filter((t) => roles.coachedTeamIds.includes(t.id)).map(teamDisplayName);
}

/** Un coach n'a de droits que sur ses équipes : sans équipe, il ne peut rien gérer (plans 27 et 28). */
export function isCoachWithoutTeam(roles: PublicRoles, teams: readonly TeamDto[]): boolean {
  return roles.publicCoach && coachedTeamNames(roles, teams).length === 0;
}

export const sameRoles = (a: PublicRoles, b: PublicRoles): boolean =>
  a.publicCoach === b.publicCoach && a.publicCoordinator === b.publicCoordinator && a.publicAdmin === b.publicAdmin && [...a.coachedTeamIds].sort().join() === [...b.coachedTeamIds].sort().join();
