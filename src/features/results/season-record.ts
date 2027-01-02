import type { MatchListItemDto } from "@/lib/api/matches";
import { hasResult, matchOutcome, type MatchOutcome } from "@/features/matches/match-display";

export interface SeasonRecord {
  /** Matchs joués avec score, du plus récent au plus ancien. */
  results: MatchListItemDto[];
  won: number;
  lost: number;
  draw: number;
  played: number;
  /** Part des victoires, arrondie (0 si rien n'est joué). */
  pct: number;
  /** Plus large victoire. */
  best: { match: MatchListItemDto; gap: number } | null;
}

/** Matchs joués avec score, du plus récent au plus ancien (un match futur, sans date ou qui n'a pas eu lieu n'en fait pas partie). */
export function playedResults(matches: readonly MatchListItemDto[], now: Date = new Date()): MatchListItemDto[] {
  return matches
    .filter((m) => hasResult(m) && m.matchDatetime !== null && new Date(m.matchDatetime) <= now)
    .sort((a, b) => new Date(b.matchDatetime!).getTime() - new Date(a.matchDatetime!).getTime());
}

/** Bilan d'une série de matchs joués : le même calcul pour la page Résultats (tout le club) et l'accueil (une équipe). */
export function seasonRecord(results: readonly MatchListItemDto[]): SeasonRecord {
  const count = (outcome: MatchOutcome) => results.filter((m) => matchOutcome(m) === outcome).length;
  const won = count("win");
  const lost = count("loss");
  const draw = count("draw");
  const played = won + lost + draw;
  const best = results
    .filter((m) => matchOutcome(m) === "win")
    .map((match) => ({ match, gap: Math.abs((match.scoreHome ?? 0) - (match.scoreAway ?? 0)) }))
    .sort((a, b) => b.gap - a.gap)[0];
  return { results: [...results], won, lost, draw, played, pct: played ? Math.round((won / played) * 100) : 0, best: best ?? null };
}

/** « 7 victoires, 2 défaites », et les nuls s'il y en a. */
export function recordLabel({ won, lost, draw }: Pick<SeasonRecord, "won" | "lost" | "draw">): string {
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
  return [plural(won, "victoire"), plural(lost, "défaite"), draw > 0 ? plural(draw, "nul") : null].filter(Boolean).join(", ");
}
