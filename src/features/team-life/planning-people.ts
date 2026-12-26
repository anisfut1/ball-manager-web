import type { ActionCenterDto } from "@/lib/api/teamLife";

/** Prénoms par équipe (jouée ou coachée) ; vide si l'appareil ne suit qu'une personne : le prénom n'apprendrait rien. */
export function firstNamesByTeam(people: readonly Pick<ActionCenterDto["people"][number], "firstName" | "playerTeams" | "coachTeams">[]): Record<string, string[]> {
  const names: Record<string, string[]> = {};
  if (people.length < 2) return names;
  for (const person of people) {
    for (const id of new Set([...person.playerTeams, ...person.coachTeams].map((t) => t.id))) (names[id] ??= []).push(person.firstName);
  }
  return names;
}
