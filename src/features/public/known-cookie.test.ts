// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { forgetHomeClub, setKnownCookie } from "./known-cookie";

const written: string[] = [];
beforeEach(() => {
  written.length = 0;
  vi.spyOn(document, "cookie", "set").mockImplementation((value) => void written.push(value));
});

it("reconnu : le club est aussi retenu pour la page d'accueil, sans aucun jeton", () => {
  setKnownCookie("demo", true);
  expect(written).toEqual([expect.stringMatching(/^scsb-public-known=1; Path=\/public\/demo;/), expect.stringMatching(/^bm-home-club=demo; Path=\/;/)]);
});

it("déconnexion : les deux repères sont effacés", () => {
  setKnownCookie("demo", false);
  forgetHomeClub();
  expect(written).toHaveLength(3);
  expect(written.every((cookie) => cookie.includes("Max-Age=0"))).toBe(true);
});
