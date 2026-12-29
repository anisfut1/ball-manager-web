// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { MatchListItemDto } from "@/lib/api/matches";
import { buildCupGroups } from "./cup-groups";
import { buildResultGroups } from "./result-groups";
import { ResultsView } from "./ResultsView";

afterEach(cleanup);
const match = { id: "m1", numero: "123", journee: null, matchDatetime: "2026-12-13T11:00:00Z", isHome: true, teamName: "Seniors 2 (M)", competitionName: "COUPE DEPARTEMENTALE SM 1/8", competitionType: "cup", categoryLabel: "Seniors", opponentName: "St Gély", opponentLogoUrl: null, venueLabel: null, scoreHome: 72, scoreAway: 58, status: "played", emarqueStatus: "imported", derogationStatus: null } satisfies MatchListItemDto;
const NOW = new Date("2026-12-29T12:00:00Z");
const show = (matches: MatchListItemDto[], selectedKey: string | null) =>
  render(<ResultsView groups={buildResultGroups(matches, [], "Club", NOW)} cups={buildCupGroups(matches, NOW)} selectedKey={selectedKey} basePath="/r" matchBasePath="/m" club={{ name: "Club", logoUrl: null }} />);

it("le filtre « Coupes » montre chaque coupe, son dernier tour et ses matchs", () => {
  show([match], "coupes");
  expect(screen.getByRole("link", { name: "Coupes" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Toutes" }).getAttribute("aria-current")).toBeNull();
  expect(screen.getByRole("heading", { name: "COUPE DEPARTEMENTALE SM" })).toBeTruthy();
  expect(screen.getByText("Dernier tour joué : huitième de finale")).toBeTruthy();
  expect(screen.getByRole("link", { name: /score 72 à 58/ }).getAttribute("href")).toBe("/m/m1");
});

it("aucun match de coupe : pas de filtre, et l'adresse retombe sur toutes les équipes", () => {
  show([{ ...match, competitionType: "league" }], "coupes");
  expect(screen.queryByRole("link", { name: "Coupes" })).toBeNull();
  expect(screen.getByRole("link", { name: "Toutes" }).getAttribute("aria-current")).toBe("page");
});
