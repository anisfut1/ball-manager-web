import type { TableAssignmentsForMatchDto } from "@/lib/api/tables";

/** Matchs fictifs des Tables de marque, autour du samedi 12 décembre 2026. */
type Slot = NonNullable<TableAssignmentsForMatchDto["assignments"]["scorer"]>;
export const NOW = new Date("2026-12-09T09:00:00Z");

export const slot = (id: string, name: string, conflictReason: string | null = null): Slot => ({
  id: `a-${id}`,
  licencie: { id, firstName: name, lastName: "Exemple", photoUrl: null },
  teams: [{ id: "u18", name: "U18 (M)" }],
  hasConflict: conflictReason !== null,
  conflictReason,
});

export function tableMatch(id: string, matchDatetime: string, over: { team?: string; opponent?: string; status?: string; posts?: Partial<TableAssignmentsForMatchDto["assignments"]>; refereeNotNeeded?: boolean } = {}): TableAssignmentsForMatchDto {
  const assignments = { scorer: null, timekeeper: null, clubDelegate: null, referee: null, ...over.posts };
  return {
    match: { id, numero: null, matchDatetime, teamName: over.team ?? "U13 (F)", opponentName: over.opponent ?? "Agde", venueLabel: "Gymnase Démo", status: over.status ?? "scheduled" },
    assignments,
    refereeNotNeeded: over.refereeNotNeeded ?? false,
    hasConflict: Object.values(assignments).some((s) => s?.hasConflict),
  } as TableAssignmentsForMatchDto;
}

/** Samedi 14:00 : Alix marqueur, Camille en conflit au chrono, délégué et arbitre libres. Samedi 16:00 : complet, arbitre officiel. */
export const WEEKEND = [
  tableMatch("m1", "2026-12-12T13:00:00Z", { posts: { scorer: slot("alix", "Alix"), timekeeper: slot("camille", "Camille", "Match extérieur avec U18 (M) à 14:30") } }),
  tableMatch("m2", "2026-12-12T15:00:00Z", { team: "U15 (M)", opponent: "Mauguio", refereeNotNeeded: true, posts: { scorer: slot("noa", "Noa"), timekeeper: slot("lou", "Louison"), clubDelegate: slot("mae", "Maé") } }),
];
