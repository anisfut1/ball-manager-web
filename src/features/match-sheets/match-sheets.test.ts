import { describe, expect, it } from "vitest";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { findMatchForFile, groupByWeek, parseSheetFilename } from "./match-sheets";

const match = (matchId: string, over: Partial<MatchSheetToCollectDto>): MatchSheetToCollectDto => ({
  matchId, season: "2026-2027", division: null, divisionCode: "DMU11", matchDatetime: "2026-12-13T11:00:00.000Z", homeTeam: "U11 (M)", awayTeam: "Agde Basket - 1", numero: "5011", ...over,
});
const found = (filename: string, ...matches: MatchSheetToCollectDto[]) => findMatchForFile(filename, matches)?.matchId ?? null;

describe("nom des ZIP de FBI", () => {
  it("donne la division et le numéro", () => {
    expect(parseSheetFilename("0034_CDSM_A_123_IE-CLUB_EXEMPLE-2_ST_GELY_BASKETBALL-3.zip")).toEqual({ division: "CDSM", numero: "123" });
    expect(parseSheetFilename("feuille.zip")).toBeNull();
    expect(parseSheetFilename("vacances_2026_photos.zip")).toBeNull();
  });

  it("même numéro dans deux divisions : la division décide", () => {
    expect(found("0034_DM3_A_5011_A_B.zip", match("u11", {}), match("dm3", { divisionCode: "DM3" }))).toBe("dm3");
    expect(found("0034_PRF_A_5011_A_B.zip", match("u11", {}))).toBeNull();
  });

  it("division abrégée par FBI : acceptée seulement si l'adversaire est le bon", () => {
    const cup = match("coupe", { divisionCode: "CDSM-8", numero: "123", awayTeam: "St Gély Basketball - 3" });
    expect(found("0034_CDSM_A_123_IE-CLUB_EXEMPLE-2_ST_GELY_BASKETBALL-3.zip", cup)).toBe("coupe");
    expect(found("0034_CDSM_A_123_IE-CLUB_EXEMPLE-2_MAUGUIO_BASKET-3.zip", cup)).toBeNull();
  });

  it("aucun choix au hasard entre deux matchs possibles", () => {
    expect(found("0034_DMU11_A_5011_A_B.zip", match("a", {}), match("b", {}))).toBeNull();
  });
});

describe("semaines", () => {
  it("de lundi à dimanche à l'heure de Paris, la plus récente d'abord, matchs dans l'ordre de FBI", () => {
    const weeks = groupByWeek([
      match("dimanche", { matchDatetime: "2026-12-13T11:00:00.000Z" }),
      match("samedi", { matchDatetime: "2026-12-12T19:00:00.000Z" }),
      match("lundi", { matchDatetime: "2026-12-13T23:30:00.000Z" }),
      match("sans-date", { matchDatetime: null }),
    ]);
    expect(weeks.map((w) => [w.label, w.from, w.to, w.matches.map((m) => m.matchId)])).toEqual([
      ["Semaine du 14 décembre", "14/12/2026", "14/12/2026", ["lundi"]],
      ["Semaine du 7 décembre", "12/12/2026", "13/12/2026", ["samedi", "dimanche"]],
      ["Date inconnue", null, null, ["sans-date"]],
    ]);
  });
});
