import { teamDisplayName } from "@/features/team-life/labels";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import { playerTeamIds } from "./player-teams";
import type { RosterFilter } from "./roster-view";

/** « Sans équipe » : valeur conventionnelle, jamais une chaîne vide ambiguë avec un vrai identifiant. */
export const NO_TEAM = "__no_team__";

export interface RosterGroup {
  key: string;
  teamId: string | null;
  title: string;
  people: LicencieDto[];
  coaches: string[];
  /** Personnes actives sans accès ouvert ; 0 aussi quand l'information n'est pas donnée. */
  notConnected: number;
}

const isYouth = (label: string) => /^U\d/.test(label);

/** « U13 (F) » ; les jeunes d'abord, U9 avant U11, puis les autres équipes. */
export function sortedTeams(teams: readonly TeamDto[]): { id: string; label: string }[] {
  return teams.map((t) => ({ id: t.id, label: teamDisplayName(t) })).sort((a, b) => Number(isYouth(b.label)) - Number(isYouth(a.label)) || a.label.localeCompare(b.label, "fr", { numeric: true }));
}

const isNotConnected = (l: LicencieDto) => l.active && l.reachable === false;

export function rosterGroups(people: readonly LicencieDto[], teams: readonly TeamDto[]): RosterGroup[] {
  const known = new Set(teams.map((t) => t.id));
  const group = (key: string, teamId: string | null, title: string): RosterGroup => {
    const members = people.filter((l) => (teamId ? playerTeamIds(l).includes(teamId) : !playerTeamIds(l).some((id) => known.has(id))));
    const coaches = teamId ? people.filter((l) => l.active && l.publicCoach && l.coachedTeamIds.includes(teamId)).map((l) => `${l.firstName} ${l.lastName}`) : [];
    return { key, teamId, title, people: members, coaches, notConnected: members.filter(isNotConnected).length };
  };
  return [...sortedTeams(teams).map((t) => group(t.id, t.id, t.label)), group(NO_TEAM, null, "Sans équipe")];
}

/** Filtres d'un admin, dans l'ordre d'affichage. Une fiche inactive a quitté le club : elle n'attend plus rien. */
export function rosterFilters(notInFbiIds: readonly string[]): { key: RosterFilter; label: string; test: (l: LicencieDto) => boolean }[] {
  const gone = new Set(notInFbiIds);
  return [
    { key: "all", label: "Tout le monde", test: () => true },
    { key: "off", label: "Pas connectés", test: isNotConnected },
    { key: "mail", label: "Sans email", test: (l) => l.active && !l.email },
    { key: "team", label: "Sans équipe", test: (l) => l.active && !l.teamId },
    { key: "coach", label: "Coachs", test: (l) => l.active && l.publicCoach },
    { key: "gone", label: "Plus dans FBI", test: (l) => l.active && gone.has(l.id) },
  ];
}
