export interface TeamChoice {
  id: string;
  label: string;
}

export interface TeamGroup<T extends TeamChoice = TeamChoice> {
  title: string;
  teams: T[];
}

const YOUTH = /^(u\s?\d+|baby|mini|babies)/i;
const ADULT = /^(s[fm]\b|s[eé]nior|loisir|v[eé]t[eé]ran|\+\s?\d+)/i;

/**
 * Équipes du panneau de filtre, le même partout (REGLES_UI.md §1) : les siennes d'abord, puis jeunes, seniors et loisir,
 * et « Autres » pour un nom qui n'entre nulle part. Chaque équipe n'est montrée qu'une fois ; un groupe vide, jamais.
 */
export function teamGroups<T extends TeamChoice>(teams: readonly T[], mine: readonly string[] = []): TeamGroup<T>[] {
  const own = new Set(mine);
  const sorted = [...teams].sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
  const kind = (team: T) => (own.has(team.id) ? "Mes équipes" : YOUTH.test(team.label) ? "Jeunes" : ADULT.test(team.label) ? "Seniors et loisir" : "Autres");
  return ["Mes équipes", "Jeunes", "Seniors et loisir", "Autres"].map((title) => ({ title, teams: sorted.filter((team) => kind(team) === title) })).filter((group) => group.teams.length > 0);
}

/** Ce que dit le bouton : « Toutes les équipes », « U13 F et U15 M », « 3 équipes ». */
export function teamsLabel(teams: readonly TeamChoice[], selected: readonly string[]): string {
  const chosen = teams.filter((team) => selected.includes(team.id)).map((team) => team.label);
  if (chosen.length === 0) return "Toutes les équipes";
  return chosen.length <= 2 ? chosen.join(" et ") : `${chosen.length} équipes`;
}
