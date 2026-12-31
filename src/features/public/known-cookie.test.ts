// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { forgetHomeClub, setKnownCookie } from "./known-cookie";

const written: string[] = [];
let present = "";
beforeEach(() => {
  [written.length, present] = [0, ""];
  vi.spyOn(document, "cookie", "set").mockImplementation((value) => void written.push(value));
  vi.spyOn(document, "cookie", "get").mockImplementation(() => present);
});

it("reconnu : le club est aussi retenu pour la page d'accueil, sans aucun jeton", () => {
  setKnownCookie("demo", true);
  expect(written).toEqual([expect.stringMatching(/^scsb-public-known=1; Path=\/public\/demo;/), expect.stringMatching(/^bm-home-club=demo; Path=\/;/)]);
});

it("plus reconnu dans ce club : repères effacés", () => {
  present = "autre=1; bm-home-club=demo";
  setKnownCookie("demo", false);
  expect(written).toEqual([expect.stringMatching(/^scsb-public-known=;.*Max-Age=0/), expect.stringMatching(/^bm-home-club=;.*Max-Age=0/)]);
});

it("simple visite d'un autre club : le sien n'est pas oublié", () => {
  present = "bm-home-club=demo";
  setKnownCookie("demo-2", false);
  expect(written).toHaveLength(1);
});

it("déconnexion : la page d'accueil redevient publique, quel que soit le club", () => {
  forgetHomeClub();
  expect(written).toEqual([expect.stringMatching(/^bm-home-club=;.*Max-Age=0/)]);
});
