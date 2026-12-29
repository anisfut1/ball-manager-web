import type { MatchListItemDto } from "@/lib/api/matches";
import { groupKey } from "./result-groups";
import { playedResults } from "./season-record";

/** Valeur de `?equipe=` qui ouvre les coupes. */
export const CUPS_KEY = "coupes";

export interface CupGroup {
  key: string;
  /** « COUPE DEPARTEMENTALE SM », sans le tour. */
  name: string;
  /** Dernier tour joué, ex. « Quart de finale » ; `null` si la FFBB ne le précise pas. */
  lastRound: string | null;
  /** Matchs joués avec score, du plus récent au plus ancien. */
  results: MatchListItemDto[];
}

const ROUNDS: Record<string, string> = { "1": "Finale", "2": "Demi-finale", "4": "Quart de finale", "8": "Huitième de finale", "16": "Seizième de finale", "32": "Trente-deuxième de finale" };

/** La FFBB crée une compétition par tour (« COUPE DEPARTEMENTALE SM 1/8 ») : sépare la coupe du tour. */
export function splitCupName(competitionName: string): { name: string; round: string | null } {
  const match = competitionName.match(/^(.+?)[\s-]+(?:1\/(\d+)|finale)$/i);
  const round = match ? ROUNDS[match[2] ?? "1"] : undefined;
  return match && round ? { name: match[1]!, round } : { name: competitionName, round: null };
}

/** Résultats de coupe, un groupe par coupe : tous ses tours ensemble. */
export function buildCupGroups(matches: readonly MatchListItemDto[], now: Date = new Date()): CupGroup[] {
  const groups = new Map<string, CupGroup>();
  for (const match of playedResults(matches, now)) {
    if (match.competitionType !== "cup") continue;
    const { name, round } = splitCupName(match.competitionName ?? "Coupe");
    const key = groupKey(name);
    const group = groups.get(key) ?? { key, name, lastRound: round, results: [] };
    group.results.push(match);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
}
