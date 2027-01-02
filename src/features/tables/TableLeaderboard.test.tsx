// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { leaderboardSummary, TableLeaderboard } from "./TableLeaderboard";
import type { TableLeaderboardDto } from "@/lib/api/publicTables";

afterEach(cleanup);

const entry = (rank: number, id: string, firstName: string, lastName: string) => ({
  rank,
  licencie: { id, firstName, lastName, photoUrl: null },
  done: 10 - rank,
  upcoming: 0,
  byRole: [],
});
const leaderboard = (entries: ReturnType<typeof entry>[]): TableLeaderboardDto => ({ season: "2026-2027", totalDone: 20, entries }) as unknown as TableLeaderboardDto;
const FIVE = [entry(1, "id-1", "Lina", "M."), entry(2, "id-2", "Hugo", "B."), entry(3, "id-3", "Sam", "D."), entry(4, "id-4", "Inès", "R."), entry(5, "id-5", "Noé", "T.")];

describe("TableLeaderboard — visiteur anonyme (sans playerBasePath)", () => {
  it("aucun lien vers une fiche, podium comme liste", () => {
    render(<TableLeaderboard leaderboard={leaderboard(FIVE)} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("nom réduit tel que reçu, avatar à initiales sans double point", () => {
    const { container } = render(<TableLeaderboard leaderboard={leaderboard(FIVE)} />);
    expect(screen.getByText("Inès R.")).toBeTruthy();
    expect(container.textContent).not.toContain("..");
    expect(container.textContent).toContain("IR");
  });
});

describe("TableLeaderboard — viewer (avec playerBasePath)", () => {
  it("un lien par entrée, vers la fiche", () => {
    render(<TableLeaderboard leaderboard={leaderboard(FIVE)} playerBasePath="/public/sete/joueurs" />);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toHaveLength(5);
    expect(hrefs).toContain("/public/sete/joueurs/id-1");
    expect(hrefs).toContain("/public/sete/joueurs/id-4");
  });
});

describe("TableLeaderboard — clés React", () => {
  it("deux entrées de même nom (et même identifiant) : aucun avertissement de clé", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<TableLeaderboard leaderboard={leaderboard([entry(1, "x", "Lina", "M."), entry(2, "x", "Lina", "M."), entry(3, "x", "Lina", "M."), entry(4, "x", "Lina", "M."), entry(4, "x", "Lina", "M.")])} />);
    const keyWarnings = spy.mock.calls.filter((c) => String(c[0]).includes("same key") || String(c.join(" ")).includes("unique \"key\""));
    spy.mockRestore();
    expect(keyWarnings).toHaveLength(0);
  });
});

describe("TableLeaderboard — podium", () => {
  it("ordre du classement dans la page ; place, nom entier et nombre lus à voix haute", () => {
    render(<TableLeaderboard leaderboard={leaderboard(FIVE)} />);
    const spots = within(screen.getByRole("region", { name: "Podium" })).getAllByRole("listitem");
    expect(spots.map((s) => s.querySelector(".sr-only")?.textContent)).toEqual(["1re place, Lina M., ", "2e place, Hugo B., ", "3e place, Sam D., "]);
    expect(spots[0]!.textContent).toContain("9 tables");
  });

  it("nom court à l'écran, nom entier au survol", () => {
    render(<TableLeaderboard leaderboard={leaderboard([entry(1, "a", "Camille", "Exemple")])} />);
    expect(screen.getByText("Camille E.")).toBeTruthy();
    expect(screen.getByTitle("Camille Exemple")).toBeTruthy();
  });

  it("ex æquo : même rang, donc même marche", () => {
    const { container } = render(<TableLeaderboard leaderboard={leaderboard([entry(1, "a", "Lina", "M."), entry(1, "b", "Hugo", "B."), entry(3, "c", "Sam", "D.")])} />);
    expect([...container.querySelectorAll("[data-rank]")].map((e) => e.getAttribute("data-rank"))).toEqual(["1", "1", "3"]);
  });

  it("trois personnes ou moins : pas de liste vide à côté", () => {
    render(<TableLeaderboard leaderboard={leaderboard(FIVE.slice(0, 2))} />);
    expect(screen.queryByRole("list", { name: "Suite du classement" })).toBeNull();
  });

  it("la suite dit les rôles tenus et ce qui est prévu", () => {
    const lina = { ...entry(4, "d", "Inès", "R."), upcoming: 1, byRole: [{ role: "SCORER", count: 3 }, { role: "TIMEKEEPER", count: 1 }] } as unknown as ReturnType<typeof entry>;
    render(<TableLeaderboard leaderboard={leaderboard([...FIVE.slice(0, 3), lina])} />);
    expect(screen.getByText("Marqueur 3 fois, chronométreur 1 fois, 1 à venir")).toBeTruthy();
  });

  it("résumé sous le titre", () => {
    expect(leaderboardSummary({ totalDone: 38 })).toBe("38 tables tenues cette saison. Merci à toutes et tous");
    expect(leaderboardSummary({ totalDone: 1 })).toBe("1 table tenue cette saison. Merci à toutes et tous");
    expect(leaderboardSummary({ totalDone: 0 })).toBeUndefined();
  });
});
