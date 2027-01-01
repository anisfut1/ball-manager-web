import { describe, expect, it } from "vitest";
import type { MatchListItemDto } from "@/lib/api/matches";
import { dashboardMatches, weekPreview } from "./week";

const NOW = new Date("2027-01-07T10:00:00Z"); // jeudi
const match = (id: string, matchDatetime: string | null, over: Partial<MatchListItemDto> = {}) => ({ id, matchDatetime, status: "scheduled", isHome: true, scoreHome: null, scoreAway: null, ...over }) as MatchListItemDto;

describe("dashboardMatches", () => {
  it("un match reporté, annulé ou forfait n'est jamais le prochain, ni compté ; il reste dans la liste", () => {
    const { next, week, sentence } = dashboardMatches([match("c", "2027-01-16T10:00:00Z"), match("b", "2027-01-09T14:00:00Z", { isHome: false }), match("a", "2027-01-09T09:00:00Z", { status: "cancelled" }), match("p", "2027-01-09T10:00:00Z", { status: "postponed" }), match("f", "2027-01-09T11:00:00Z", { status: "forfeit" }), match("?", null)], NOW);
    expect(next?.id).toBe("b");
    expect(week.map((m) => m.id)).toEqual(["a", "p", "f", "b"]);
    expect(sentence).toBe("1 match ce week-end, dont aucun à domicile. 2 d'ici la fin de saison");
  });

  it("un match en semaine : « cette semaine », jamais « ce week-end »", () => {
    expect(dashboardMatches([match("mer", "2027-01-06T19:00:00Z"), match("sam", "2027-01-09T09:00:00Z")], NOW)).toMatchObject({ weekName: "cette semaine", sentence: "2 matchs cette semaine, dont 2 à domicile. 1 d'ici la fin de saison" });
  });

  it("rien cette semaine, ni ensuite", () => {
    expect(dashboardMatches([], NOW)).toMatchObject({ next: null, sentence: "Aucun match ce week-end" });
  });

  it("résultats du plus récent au plus ancien, et les victoires", () => {
    const played = { status: "played" } as const;
    const { results, wins } = dashboardMatches([match("1", "2026-12-12T14:00:00Z", { ...played, scoreHome: 50, scoreAway: 40 }), match("2", "2026-12-19T14:00:00Z", { ...played, scoreHome: 50, scoreAway: 40, isHome: false }), match("3", "2026-12-20T14:00:00Z")], NOW);
    expect([results.map((m) => m.id), wins]).toEqual([["2", "1"], 1]);
  });
});

describe("weekPreview", () => {
  const week = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-09", "2027-01-10"].map((day) => match(day, `${day}T14:00:00Z`));
  const ids = (now: string, max: number) => weekPreview(week, new Date(now), max).map((m) => m.id.slice(-2));

  it("semaine longue : les matchs du jour passent avant ceux déjà joués, sans laisser de place vide", () => {
    expect(ids("2027-01-10T10:00:00Z", 3)).toEqual(["06", "09", "10"]);
    expect(ids("2027-01-05T10:00:00Z", 3)).toEqual(["05", "06", "09"]);
    expect(ids("2027-01-10T10:00:00Z", 8)).toHaveLength(5);
  });
});
