import { expect, it } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import { sortedTeams } from "./roster-groups";

it("équipes : jeunes d'abord, U9 avant U11, féminines et masculines distinguées, puis les autres", () => {
  const teams = [["Loisir", null], ["U13", "M"], ["SM", "M"], ["U11", null], ["U13", "F"], ["U9", "M"]].map(([name, sexe], i) => ({ id: String(i), name, sexe })) as unknown as TeamDto[];
  expect(sortedTeams(teams).map((t) => t.label)).toEqual(["U9 (M)", "U11", "U13 (F)", "U13 (M)", "Loisir", "SM (M)"]);
});
