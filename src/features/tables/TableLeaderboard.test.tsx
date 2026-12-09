// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TableLeaderboard } from "./TableLeaderboard";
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
