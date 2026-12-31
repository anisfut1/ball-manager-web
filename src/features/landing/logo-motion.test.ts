import { describe, expect, it } from "vitest";
import { LOGO_DURATION, logoFrame } from "./logo-motion";

const numbers = (text: string) => (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const start = (path: string) => numbers(path).slice(0, 2);

describe("logo animé", () => {
  it("se termine sur le logo exact : ballon parti, B rempli, M en place, reflet passé", () => {
    const end = logoFrame(LOGO_DURATION);
    expect(end).toMatchObject({ lines: 1, cutX: 90, inkWidth: 500, m: { x: -0, opacity: 1 }, rim: "", loops: { d: "", width: 0 }, shine: { opacity: 0 } });
    expect(end.ball.opacity).toBe(0);
    expect(end.shadow.opacity).toBe(0);
    expect(logoFrame(99)).toEqual(end);
  });

  it("commence hors de l'image, sans B ni M", () => {
    const first = logoFrame(0);
    expect(numbers(first.ball.transform)[1]).toBeLessThan(-300);
    expect(first).toMatchObject({ inkWidth: 0, lines: 0, m: { opacity: 0 } });
    expect(logoFrame(-1)).toEqual(first);
  });

  it("le ballon ne passe jamais sous le sol, et touche deux fois avant de s'arrêter", () => {
    const bottom = (t: number) => {
      const [, y, , sy] = numbers(logoFrame(t).ball.transform);
      return y! + 260 * sy!;
    };
    for (let t = 0; t <= 1.7; t += 0.02) expect(bottom(t)).toBeLessThanOrEqual(810);
    for (const landing of [0.42, 1, 1.5]) expect(bottom(landing)).toBeCloseTo(809, 0);
    expect(bottom(0.71)).toBeLessThan(700);
  });

  it("chaque trait du ballon arrive à l'endroit du trait du logo qui le remplace", () => {
    const [rim, meridian, equator] = logoFrame(2.12).seams.d.split("M").filter(Boolean);
    // Repère du ballon, centré en (177, 549).
    expect(start(rim!)).toEqual([19, -259]);
    expect(start(meridian!)).toEqual([-30, -169]);
    expect(start(equator!)).toEqual([-87, -11.5]);
  });

  it("aucun saut entre deux images : les traits glissent, ils ne sautent pas", () => {
    let before = numbers(logoFrame(1.62).seams.d);
    for (let t = 1.62; t <= 2.2; t += 1 / 60) {
      const now = numbers(logoFrame(t).seams.d);
      expect(now).toHaveLength(before.length);
      expect(Math.max(...now.map((n, i) => Math.abs(n - before[i]!)))).toBeLessThan(40);
      before = now;
    }
  });

  it("jamais de nombre illisible pour le navigateur", () => {
    for (let t = 0; t <= LOGO_DURATION; t += 0.01) expect(JSON.stringify(logoFrame(t))).not.toMatch(/NaN|Infinity|null|undefined/);
  });
});
