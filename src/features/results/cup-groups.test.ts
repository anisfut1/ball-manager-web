import { describe, expect, it } from "vitest";
import type { MatchListItemDto } from "@/lib/api/matches";
import { buildCupGroups, splitCupName } from "./cup-groups";
import { buildResultGroups } from "./result-groups";

const NOW = new Date("2026-12-29T12:00:00Z");
const cup = (id: string, competitionName: string, date: string, over: Partial<MatchListItemDto> = {}): MatchListItemDto => ({
  id, numero: "123", journee: null, matchDatetime: date, isHome: true, teamName: "Seniors 2 (M)", competitionName, competitionType: "cup", categoryLabel: "Seniors",
  opponentName: "St Gély", opponentLogoUrl: null, venueLabel: null, scoreHome: 72, scoreAway: 58, status: "played", emarqueStatus: "imported", derogationStatus: null, ...over,
});

describe("résultats de coupe", () => {
  it("réunit tous les tours d'une coupe, du plus récent au plus ancien", () => {
    const groups = buildCupGroups(
      [
        cup("huitieme", "COUPE DEPARTEMENTALE SM 1/8", "2026-11-15T12:00:00Z"),
        cup("quart", "COUPE DEPARTEMENTALE SM 1/4", "2026-12-13T12:00:00Z"),
        cup("trophee", "TROPHEE AVENIR SM 1/8", "2026-11-22T12:00:00Z"),
      ],
      NOW,
    );
    expect(groups.map((g) => [g.name, g.lastRound, g.results.map((m) => m.id)])).toEqual([
      ["COUPE DEPARTEMENTALE SM", "Quart de finale", ["quart", "huitieme"]],
      ["TROPHEE AVENIR SM", "Huitième de finale", ["trophee"]],
    ]);
  });

  it("ignore championnat, 3x3, plateaux, matchs à venir ou sans score", () => {
    const others = (["league", "three_x_three", "gathering", null] as const).map((competitionType, i) => cup(`x${i}`, "X", "2026-12-01T12:00:00Z", { competitionType }));
    expect(buildCupGroups([...others, cup("futur", "COUPE SM 1/2", "2027-01-10T12:00:00Z"), cup("sans-score", "COUPE SM 1/2", "2026-12-01T12:00:00Z", { scoreHome: null, scoreAway: null })], NOW)).toEqual([]);
  });

  it("garde le nom entier quand la FFBB ne donne pas de tour connu", () => {
    expect(splitCupName("COUPE DE FRANCE")).toEqual({ name: "COUPE DE FRANCE", round: null });
    expect(splitCupName("COUPE U15 1/3")).toEqual({ name: "COUPE U15 1/3", round: null });
    expect(splitCupName("COUPE DEPARTEMENTALE U18F 1/2")).toEqual({ name: "COUPE DEPARTEMENTALE U18F", round: "Demi-finale" });
    expect(splitCupName("COUPE DEPARTEMENTALE SM FINALE")).toEqual({ name: "COUPE DEPARTEMENTALE SM", round: "Finale" });
  });

  it("le match reste compté dans son équipe, sans remplacer le nom de son championnat", () => {
    const league = cup("championnat", "Départementale masculine seniors - Division 2", "2026-10-04T12:00:00Z", { competitionType: "league" });
    const [team] = buildResultGroups([cup("coupe", "COUPE DEPARTEMENTALE SM 1/4", "2026-12-13T12:00:00Z"), cup("3x3", "Départementale 3x3", "2026-12-20T12:00:00Z", { competitionType: "three_x_three" }), league], [], "Club", NOW);
    expect(team!.competitionName).toBe("Départementale masculine seniors - Division 2");
    expect(team!.results).toHaveLength(3);
  });
});
