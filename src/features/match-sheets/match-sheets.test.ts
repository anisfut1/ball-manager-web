import { describe, expect, it } from "vitest";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { findMatchForFile, groupByWeek, parseSheetFilename } from "./match-sheets";

const match = (matchId: string, over: Partial<MatchSheetToCollectDto>): MatchSheetToCollectDto => ({
  matchId, season: "2026-2027", division: null, divisionCode: "DMU11", matchDatetime: "2026-12-13T11:00:00.000Z", homeTeam: "U11 (M)", awayTeam: "Agde Basket - 1", opponent: "Agde Basket - 1", numero: "5011", ...over,
});
const found = (filename: string, ...matches: MatchSheetToCollectDto[]) => {
  const result = findMatchForFile(filename, matches);
  return result.kind === "match" ? result.match.matchId : result.kind;
};

describe("nom des ZIP de FBI", () => {
  it("donne la division et le numéro, à leur place même si la poule est un nombre", () => {
    expect(parseSheetFilename("0034_CDSM_A_123_IE-CLUB_EXEMPLE-2_ST_GELY_BASKETBALL-3.zip")).toEqual({ division: "CDSM", numero: 123 });
    expect(parseSheetFilename("0034_DMU15_1_1001_A_B.zip")).toEqual({ division: "DMU15", numero: 1001 });
    expect(parseSheetFilename("feuille.zip")).toBeNull();
    expect(parseSheetFilename("vacances_2026_photos.zip")).toBeNull();
  });

  it("division, numéro et adversaire concordent : le match est trouvé, même numéro ailleurs compris", () => {
    expect(found("0034_DM3_A_5011_CLUB-3_AGDE_BASKET-1.zip", match("u11", {}), match("dm3", { divisionCode: "DM3" }))).toBe("dm3");
    expect(found("0034_DMU11_A_5011_AGDE_BASKET-1_CLUB-1 (1).zip", match("u11", {}))).toBe("u11");
  });

  it("vieux ZIP avec la même division et le même numéro, autre adversaire : jamais rangé seul", () => {
    expect(found("0034_DMU11_A_5011_CLUB-1_MAUGUIO_BASKET-1.zip", match("u11", {}))).toBe("unsure");
  });

  it("l'équipe du club ne confirme rien, ni un mot commun à plusieurs clubs", () => {
    expect(found("0034_DMU11_MED-B_5011_CLUB-1_MAUGUIO_BASKET-1.zip", match("u11", { divisionCode: "DMU11-2" }))).toBe("unsure");
    expect(found("0034_DMU11_A_5011_CLUB-1_ASPTT_MONTPELLIER-1.zip", match("u11", { opponent: "OUEST MONTPELLIER METROPOLE - 1" }))).toBe("unsure");
    expect(found("0034_DMU11_A_5011_CLUB-1_BASKET_CLUB-1.zip", match("u11", { opponent: "BASKET CLUB" }))).toBe("unsure");
  });

  it("division abrégée par FBI", () => {
    const cup = match("coupe", { divisionCode: "CDSM-8", numero: "123", opponent: "St Gély Basketball - 3" });
    expect(found("0034_CDSM_A_123_IE-CLUB_EXEMPLE-2_ST_GELY_BASKETBALL-3.zip", cup)).toBe("coupe");
  });

  it("sans feuille attendue : pas attendu ; division inconnue ou deux matchs possibles : incertain", () => {
    expect(found("0034_PRF_A_5011_CLUB-1_AGDE_BASKET-1.zip", match("u11", {}))).toBe("not_expected");
    expect(found("0034_DMU11_A_5011_CLUB-1_AGDE_BASKET-1.zip", match("u11", { divisionCode: null }))).toBe("unsure");
    expect(found("0034_DMU11_A_5011_CLUB-1_AGDE_BASKET-1.zip", match("a", {}), match("b", {}))).toBe("unsure");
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
