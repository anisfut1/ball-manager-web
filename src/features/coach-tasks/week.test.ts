import { describe, expect, it } from "vitest";
import { shiftWeek, weekRangeLabel } from "./week";

describe("semaines", () => {
  it("passe d'une semaine à l'autre, même à cheval sur deux mois", () => {
    expect(shiftWeek("2026-11-30", 1)).toBe("2026-12-07");
    expect(shiftWeek("2026-11-30", -1)).toBe("2026-11-23");
  });

  it("affiche la semaine du lundi au dimanche", () => {
    expect(weekRangeLabel("2026-11-30")).toBe("du 30 nov. au 6 déc.");
  });
});
