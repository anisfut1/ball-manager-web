import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawable, fitText } from "./share-fit";

describe("texte d'une image de partage", () => {
  it("garde le français, remplace ou retire ce que nos polices n'ont pas", () => {
    expect(drawable("L’Haÿ-les-Roses — n° 2 « Œuvre » €")).toBe("L’Haÿ-les-Roses — n° 2 « Œuvre » €");
    expect(drawable("2ᵉ\u202féquipe 🏀 ★")).toBe("2e équipe");
    expect(drawable("e\u0301quipe")).toBe("équipe");
  });

  it("un texte court garde la taille voulue, un long rétrécit, un démesuré est coupé", () => {
    const room = { width: 360, max: 46, min: 28, lines: 2 };
    expect(fitText("MAUGUIO", room)).toEqual({ text: "MAUGUIO", fontSize: 46, lines: 1 });
    const long = fitText("Montpellier Métropole Basketball", room);
    expect(long).toMatchObject({ text: "Montpellier Métropole Basketball", lines: 2 });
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

/** Caractères d'un fichier de police (table `cmap`, format 4). */
function charactersOf(file: string): Set<number> {
  const font = readFileSync(file);
  const tables = Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const cmap = font.readUInt32BE(tables.find((at) => font.toString("latin1", at, at + 4) === "cmap")! + 8);
  const offsets = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, i) => cmap + font.readUInt32BE(cmap + 8 + i * 8));
  const at = offsets.find((offset) => font.readUInt16BE(offset) === 4)!;
  const segments = font.readUInt16BE(at + 6);
  const found = new Set<number>();
  for (let i = 0; i < segments; i += 2) {
    const end = font.readUInt16BE(at + 14 + i);
    const start = font.readUInt16BE(at + 16 + segments + i);
    for (let code = start; code <= end && code !== 0xffff; code += 1) found.add(code);
  }
  return found;
}

it.each(["inter-500.ttf", "inter-600.ttf"])("%s : a tout ce qu'on accepte de dessiner, sinon `next/og` appellerait Google", (name) => {
  const has = charactersOf(`src/features/share/fonts/${name}`);
  const missing = Array.from({ length: 0x2200 }, (_, code) => code).filter((code) => code > 0x20 && drawable(String.fromCharCode(code)) === String.fromCharCode(code) && !has.has(code));
  expect(has.size).toBeGreaterThan(300);
  expect(missing.map((code) => code.toString(16))).toEqual([]);
  expect(drawable("Étoile\u00ad du Port")).toBe("Étoile du Port");
});
