import { describe, expect, it } from "vitest";
import { listMatch, played, U13 } from "@/features/public-home/home.fixtures";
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

  it("aucun match : tout à zéro, pas de division", () => {
    expect(seasonRecord([])).toMatchObject({ played: 0, pct: 0, best: null });
  });
});
