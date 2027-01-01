import { expect, it } from "vitest";
import type { LicencieMatchDto } from "@/lib/api/licencies";
import { matchDay, seasonFigures } from "./season";

const NOW = new Date("2027-01-07T10:00:00Z");
const match = (matchDatetime: string | null, points: number | null, status = "played") => ({ matchDatetime, status, stats: points === null ? null : { points } }) as unknown as LicencieMatchDto;

it("la saison : les matchs joués cette saison, ni annulés ni d'une autre année", () => {
  const matches = [match("2026-12-19T14:00:00Z", 12), match("2026-12-12T14:00:00Z", 5), match("2026-12-05T14:00:00Z", null), match("2026-11-28T14:00:00Z", null, "cancelled"), match("2026-03-01T14:00:00Z", 40)];
  expect(seasonFigures(matches, NOW).map((f) => `${f.value} ${f.label}`)).toEqual(["3 matchs", "8,5 points par match", "12 meilleur"]);
  expect(seasonFigures([match("2026-12-05T14:00:00Z", null)], NOW).map((f) => f.value)).toEqual(["1", "–", "–"]);
});

it("l'année seulement hors de la saison en cours", () => {
  expect([matchDay(match("2026-12-19T14:00:00Z", 1), NOW), matchDay(match("2026-03-01T14:00:00Z", 1), NOW), matchDay(match(null, 1), NOW)]).toEqual(["19 déc.", "1 mars 2026", "À fixer"]);
});
