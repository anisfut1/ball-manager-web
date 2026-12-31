// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamResults } from "./TeamResults";

const api = vi.hoisted(() => ({ matches: vi.fn(), standings: vi.fn() }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicMatches: api.matches, listPublicStandings: api.standings }));

const match = (id: string, day: string, isHome: boolean, home: number, away: number, opponentName: string) => ({ id, matchDatetime: `${day}T14:00:00Z`, isHome, scoreHome: home, scoreAway: away, opponentName, teamName: "U13 (F)", status: "played" });
const pool = (teamId: string, updatedAt: string, position: number | null, size: number) => ({ poolId: `${teamId}${updatedAt}`, teamId, teamName: "U13 (F)", updatedAt, rows: Array.from({ length: size }, (_, i) => ({ position: position === null ? null : i + 1, isClub: i + 1 === (position ?? 1) })) });
const show = () => render(<TeamResults clubSlug="demo" clubName="Club Démo" team={{ id: "t13", name: "U13 (F)" }} base="/public/demo" />);
const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-08T10:00:00Z"), toFake: ["Date"] });
  api.matches.mockReset().mockResolvedValue([match("m1", "2026-11-28", true, 50, 40, "AGDE BASKET"), match("m2", "2026-12-05", false, 35, 41, "MAUGUIO")]);
  api.standings.mockReset().mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("saison de l'équipe", () => {
  it("bilan de cette équipe, dernier match (le club qui reçoit à gauche, avec l'issue), lien vers ses résultats", async () => {
    show();
    expect(await screen.findByRole("heading", { name: "Bilan de la saison" })).toBeTruthy();
    expect(api.matches).toHaveBeenCalledWith("demo", expect.objectContaining({ teamId: "t13" }));
    expect(document.body.textContent).toContain("Dernier match, victoire 35 : 41 à Mauguio");
    expect(href(/^Dernier match/)).toBe("/public/demo/matchs/m2");
    expect(href(/^Classement et tous les résultats/)).toBe("/public/demo/resultats?equipe=u13-f");
  });

  it("rang : poule la plus récente de cette équipe", async () => {
    api.standings.mockResolvedValue([pool("t13", "2026-10-01", 1, 6), pool("autre", "2026-12-07", 2, 9), pool("t13", "2026-12-06", 3, 8)]);
    show();
    expect(await screen.findByRole("link", { name: /^3e sur 8 de sa poule, classement et tous les résultats/ })).toBeTruthy();
  });

  it("classement en panne ou sans rang : le lien reste, sans rang inventé", async () => {
    api.standings.mockRejectedValue(new Error("panne"));
    show();
    expect(await screen.findByRole("link", { name: /^Classement et tous/ })).toBeTruthy();
    cleanup();
    api.standings.mockResolvedValue([pool("t13", "2026-12-06", null, 8)]);
    show();
    expect(await screen.findByRole("link", { name: /^Classement et tous/ })).toBeTruthy();
  });

  it("aucun match joué, ou panne : aucun bloc", async () => {
    api.matches.mockResolvedValue([]);
    const { container } = show();
    await waitFor(() => expect(api.standings).toHaveBeenCalled());
    expect(container.textContent).toBe("");
    api.matches.mockRejectedValue(new Error("panne"));
    show();
    await waitFor(() => expect(api.matches).toHaveBeenCalledTimes(2));
    expect(document.body.textContent).toBe("");
  });
});
