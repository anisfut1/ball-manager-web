import { expect, it } from "vitest";
import { isAdultTeam, matchesTeam, teamGroups, teamsLabel } from "./team-groups";

const teams = ["SM (M)", "U9 M", "U13 F", "U11 M", "Loisir", "Séniors 2", "3x3 Open", "Vétérans", "Baby"].map((label) => ({ id: label, label }));

it("les siennes d'abord, puis jeunes, seniors et loisir, autres ; chaque équipe une seule fois", () => {
  expect(teamGroups(teams, ["U13 F", "inconnue"]).map((group) => [group.title, group.teams.map((team) => team.label)])).toEqual([
    ["Mes équipes", ["U13 F"]],
    ["Jeunes", ["Baby", "U9 M", "U11 M"]],
    ["Seniors et loisir", ["Loisir", "Séniors 2", "SM (M)", "Vétérans"]],
    ["Autres", ["3x3 Open"]],
  ]);
});

it("un groupe vide n'existe pas", () => {
  expect(teamGroups([{ id: "a", label: "U9 M" }]).map((group) => group.title)).toEqual(["Jeunes"]);
});

it("le bouton dit ce qui est choisi", () => {
  expect(teamsLabel(teams, [])).toBe("Toutes les équipes");
  expect(teamsLabel(teams, ["U13 F"])).toBe("U13 F");
  expect(teamsLabel(teams, ["U13 F", "U9 M"])).toBe("U9 M et U13 F");
  expect(teamsLabel(teams, ["U13 F", "U9 M", "Loisir"])).toBe("3 équipes");
  expect(teamsLabel(teams, ["inconnue"])).toBe("Toutes les équipes");
});

it("recherche sans accents, majuscules ni espaces", () => {
  expect(matchesTeam({ label: "U13 F" }, "u13f")).toBe(true);
  expect(matchesTeam({ label: "Vétérans" }, "vete")).toBe(true);
  expect(matchesTeam({ label: "SM (M)" }, "u13")).toBe(false);
});

it("seniors et loisir : « joueurs » ; jeunes : « familles »", () => {
  expect(["SM", "SM1", "SF2", "DM1", "S1M", "SF (F)", "Seniors 1 M", "Loisir", "+35"].map(isAdultTeam)).toEqual(Array(9).fill(true));
  expect(["U13 F", "U18 (M)", "Baby", "Mini", "Section sportive"].map(isAdultTeam)).toEqual(Array(5).fill(false));
});
