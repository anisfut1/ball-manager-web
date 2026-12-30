import { describe, expect, it } from "vitest";
import { drawable, fitText } from "./share-fit";

describe("texte d'une image de partage", () => {
  it("garde le français, remplace ou retire ce que nos polices n'ont pas", () => {
    expect(drawable("L’Haÿ-les-Roses — n° 2 « Œuvre » €")).toBe("L’Haÿ-les-Roses — n° 2 « Œuvre » €");
    expect(drawable("2ᵉ\u202féquipe 🏀 ★")).toBe("2e équipe");
    expect(drawable("e\u0301quipe")).toBe("équipe");
  });

  it("un texte court garde la taille voulue, un long rétrécit, un démesuré est coupé", () => {
    const room = { width: 360, max: 46, min: 28, lines: 2, condensed: true };
    expect(fitText("MAUGUIO", room)).toEqual({ text: "MAUGUIO", fontSize: 46, lines: 1 });
    const long = fitText("MONTPELLIER METROPOLE BASKETBALL", room);
    expect(long).toMatchObject({ text: "MONTPELLIER METROPOLE BASKETBALL", lines: 2 });
    expect(long.fontSize).toBeLessThan(46);
    for (const name of ["VILLENEUVELESMAGUELONNAISES".repeat(2), "ASSOCIATION SPORTIVE ".repeat(6)]) {
      const cut = fitText(name, room);
      expect(cut).toMatchObject({ fontSize: 28 });
      expect(cut.lines).toBeLessThanOrEqual(2);
      expect(cut.text).toMatch(/…$/);
    }
    expect(fitText("", room).text).toBe("");
  });
});
