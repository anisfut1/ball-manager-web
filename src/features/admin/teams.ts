import type { TeamDto } from "@/lib/api/clubs";

export type TeamClassification = Pick<TeamDto, "category" | "sexe" | "numeroEquipe">;

/** Ordre naturel : U9 avant U11, « U11 2 » avant « U11 10 ». */
export function sortTeams<T extends { name: string }>(teams: readonly T[]): T[] {
  return [...teams].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
}

/** « U15 · Féminine · équipe 1 », `null` sans catégorie. */
export function classificationLabel({ category, sexe, numeroEquipe }: TeamClassification): string | null {
  if (!category) return null;
  return [category, sexe === "F" ? "Féminine" : sexe === "M" ? "Masculine" : null, numeroEquipe ? `équipe ${numeroEquipe}` : null].filter(Boolean).join(" · ");
}

/** La FFBB retrouve une équipe par ces trois champs : les changer lui fait perdre une équipe qu'elle connaissait. */
export function losesFfbbLink(before: TeamClassification, after: TeamClassification): boolean {
  return before.category !== null && (before.category !== after.category || before.sexe !== after.sexe || before.numeroEquipe !== after.numeroEquipe);
}
