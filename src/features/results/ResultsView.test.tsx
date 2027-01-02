// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MatchListItemDto } from "@/lib/api/matches";
import { buildCupGroups } from "./cup-groups";
import { buildResultGroups } from "./result-groups";
import { ResultsView } from "./ResultsView";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(() => {
  push.mockReset();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(cleanup);
const match = { id: "m1", numero: "123", journee: null, matchDatetime: "2026-12-13T11:00:00Z", isHome: true, teamName: "Seniors 2 (M)", competitionName: "COUPE DEPARTEMENTALE SM 1/8", competitionType: "cup", categoryLabel: "Seniors", opponentName: "St Gély", opponentLogoUrl: null, venueLabel: null, scoreHome: 72, scoreAway: 58, status: "played", emarqueStatus: "imported", derogationStatus: null } satisfies MatchListItemDto;
const NOW = new Date("2026-12-29T12:00:00Z");
const show = (matches: MatchListItemDto[], selectedKey: string | null) =>
  render(<ResultsView groups={buildResultGroups(matches, [], "Club", NOW)} cups={buildCupGroups(matches, NOW)} selectedKey={selectedKey} basePath="/r" matchBasePath="/m" club={{ name: "Club", logoUrl: null }} />);

const openFilter = () => fireEvent.click(screen.getByRole("button", { name: /^Filtrer/ }));

it("le filtre « Coupes » montre chaque coupe, son dernier tour et ses matchs", () => {
  show([match], "coupes");
  expect(screen.getByRole("button", { name: "Filtrer : Coupes" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Enlever les filtres" }).getAttribute("href")).toBe("/r");
  expect(screen.getByRole("heading", { name: "COUPE DEPARTEMENTALE SM" })).toBeTruthy();
  expect(screen.getByText("Dernier tour joué : huitième de finale")).toBeTruthy();
  expect(screen.getByRole("link", { name: /victoire 72 à 58/ }).getAttribute("href")).toBe("/m/m1");
});

it("aucun match de coupe : pas de filtre, et l'adresse retombe sur toutes les équipes", () => {
  show([{ ...match, competitionType: "league" }], "coupes");
  expect(screen.getByRole("button", { name: "Filtrer : Toutes les équipes" })).toBeTruthy();
  openFilter();
  expect(screen.queryByRole("link", { name: "Coupes" })).toBeNull();
});

it("choisir une équipe ouvre sa page ; la choisir à nouveau enlève le filtre", () => {
  const league = { ...match, competitionType: "league" as const };
  show([league], null);
  openFilter();
  fireEvent.click(screen.getByRole("button", { name: "Seniors 2 (M)" }));
  expect(push).toHaveBeenLastCalledWith("/r?equipe=seniors-2-m", { scroll: false });
  cleanup();
  show([league], "seniors-2-m");
  openFilter();
  fireEvent.click(screen.getByRole("button", { name: "Seniors 2 (M)" }));
  expect(push).toHaveBeenLastCalledWith("/r", { scroll: false });
});

it("une équipe : bilan en mots, classement annoncé même absent, résultats avec leur date", () => {
  show([{ ...match, competitionType: "league", venueLabel: "GYMNASE CLAVEL" }], "seniors-2-m");
  expect(screen.getByText("1 victoire, 0 défaite")).toBeTruthy();
  // Venus de l'accueil (plan 42).
  expect(document.body.textContent).toContain("100 % de victoires");
  expect(screen.getByRole("link", { name: "Plus large victoire +14 contre St Gély" }).getAttribute("href")).toBe("/m/m1");
  expect(screen.getByText("Classement pas encore disponible")).toBeTruthy();
  const row = within(screen.getByRole("region", { name: "Derniers résultats" })).getByRole("link");
  expect(row.getAttribute("aria-label")).toContain("dimanche 13 décembre à 12:00, victoire 72 à 58");
  // La salle est écrite aussi sur téléphone : jamais dans un bloc masqué.
  expect(within(row).getByText("Gymnase Clavel").parentElement!.className).not.toContain("hidden");
});
