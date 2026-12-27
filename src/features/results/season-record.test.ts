import { describe, expect, it } from "vitest";
import { listMatch, played, U13 } from "@/features/public-home/home.fixtures";
import { matchOutcome } from "@/features/matches/match-display";
import { playedResults, seasonRecord } from "./season-record";

describe("bilan d'une saison", () => {
  const now = new Date("2026-12-25T12:00:00Z");

  it("garde les matchs joués avec score, du plus récent au plus ancien", () => {
    const old = played("old", U13, "A", 10, 5, "2026-10-01");
    const recent = played("recent", U13, "B", 10, 5, "2026-12-01");
    const noScore = listMatch("x", U13, "C", "2026-11-01T10:00:00Z");
    const future = played("future", U13, "D", 1, 0, "2027-01-10");
    expect(playedResults([old, noScore, recent, future], now).map((m) => m.id)).toEqual(["recent", "old"]);
  });

  it("compte victoires, défaites, nuls, la part et la plus large victoire (à l'extérieur aussi)", () => {
    const away = { ...played("away", U13, "Agde", 30, 50), isHome: false };
    const record = seasonRecord([away, played("w", U13, "Sète", 41, 35), played("l", U13, "Lattes", 30, 90), played("d", U13, "Pérols", 40, 40)]);
    expect(record).toMatchObject({ won: 2, lost: 1, draw: 1, played: 4, pct: 50 });
    expect(record.best).toMatchObject({ gap: 20, match: { id: "away" } });
  });

  it("match reporté, ou annulé et forfait sans vainqueur : ni nul, ni résultat ; un forfait gagné compte", () => {
    const zero = (id: string, status: "postponed" | "cancelled" | "forfeit") => ({ ...played(id, U13, "A", 0, 0, "2026-10-01"), status });
    const won = { ...played("won", U13, "B", 20, 0, "2026-10-02"), status: "forfeit" as const };
    const lost = { ...played("lost", U13, "C", 30, 45, "2026-10-03"), status: "cancelled" as const };
    const results = playedResults([zero("r", "postponed"), zero("a", "cancelled"), zero("f", "forfeit"), won, lost], now);
    expect(results.map((m) => m.id)).toEqual(["lost", "won"]);
    expect(seasonRecord(results)).toMatchObject({ won: 1, lost: 1, draw: 0, played: 2 });
    expect(matchOutcome(zero("r", "postponed"))).toBeNull();
  });

  it("aucun match : tout à zéro, pas de division", () => {
    expect(seasonRecord([])).toMatchObject({ played: 0, pct: 0, best: null });
  });
});
