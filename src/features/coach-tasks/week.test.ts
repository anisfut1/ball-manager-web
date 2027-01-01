import { describe, expect, it } from "vitest";
import { mondayOf, shiftWeek, weekFromParam, weekRangeLabel, weekTitle } from "./week";

describe("semaines", () => {
  it("passe d'une semaine à l'autre, même à cheval sur deux mois", () => {
    expect(shiftWeek("2026-11-30", 1)).toBe("2026-12-07");
    expect(shiftWeek("2026-11-30", -1)).toBe("2026-11-23");
  });

  it("affiche la semaine du lundi au dimanche", () => {
    expect(weekRangeLabel("2026-11-30")).toBe("du 30 nov. au 6 déc.");
  });
});

describe("historique", () => {
  it("donne le jour et l'heure dans le fuseau du club", async () => {
    const { formatEventDay, formatEventTime } = await import("./history-format");
    expect(formatEventDay("2026-11-30T13:32:05Z", "Europe/Paris")).toBe("lundi 30 novembre 2026");
    expect(formatEventTime("2026-11-30T13:32:05Z", "Europe/Paris")).toBe("14:32:05");
  });
});

describe("semaine affichée", () => {
  it("adresse : ramenée au lundi, une date impossible est ignorée", () => {
    expect([weekFromParam("2027-01-07"), weekFromParam("2026-02-31"), weekFromParam("demain"), weekFromParam(undefined)]).toEqual(["2027-01-04", null, null, null]);
    expect(mondayOf("2027-01-10")).toBe("2027-01-04");
  });

  it("titre, à cheval sur deux mois ou non", () => {
    expect([weekTitle("2027-01-04"), weekTitle("2026-12-28")]).toEqual(["4 au 10 janvier", "28 décembre au 3 janvier"]);
  });
});
