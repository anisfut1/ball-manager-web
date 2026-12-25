// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import type { MatchListItemDto } from "@/lib/api/matches";
import { MatchesView } from "./MatchesView";
import { parseMatchFilters } from "./match-filters";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

/** Vendredi 25 décembre 2026 : la journée en cours est le week-end du 26 et 27. */
const NOW = new Date("2026-12-25T10:00:00.000Z");
const team = (id: string, name: string, sexe: TeamDto["sexe"], active = true): TeamDto => ({ id, name, category: null, sexe, numeroEquipe: null, active });
const TEAMS = [team("t13", "U13 F", "F"), team("t15", "U15 M", "M")];
const match = (id: string, teamName: string, opponentName: string, matchDatetime: string, over: Partial<MatchListItemDto> = {}): MatchListItemDto => ({
  id,
  numero: "1502",
  journee: "9",
  matchDatetime,
  isHome: true,
  teamName,
  competitionName: "Départementale",
  categoryLabel: null,
  opponentName,
  opponentLogoUrl: null,
  venueLabel: "GYMNASE MAURICE CLAVEL",
  scoreHome: null,
  scoreAway: null,
  status: "scheduled",
  emarqueStatus: "-",
  derogationStatus: null,
  ...over,
});
const SAT = "2026-12-26T13:00:00.000Z";
const ALL = [
  match("a", "U13 F", "AGDE", SAT),
  match("b", "U15 M", "LUNEL", "2026-12-27T10:00:00.000Z"),
  match("c", "U13 F", "MAUGUIO", "2026-12-26T09:00:00.000Z", { venueLabel: "COMPLEXE SPORTIF DU LIDO" }),
  match("d", "U15 M", "GANGES", "2026-12-26T15:00:00.000Z", { isHome: false, venueLabel: "HALLE DE GANGES" }),
  match("p", "U13 F", "JACOU", "2026-12-12T13:00:00.000Z", { scoreHome: 41, scoreAway: 35, status: "played" }),
  match("q", "U15 M", "PEROLS", "2026-12-12T15:00:00.000Z", { isHome: false, scoreHome: 60, scoreAway: 52, status: "played" }),
  match("n", "U13 F", "LATTES", "2027-01-09T13:00:00.000Z"),
];
const BASE = "/public/demo/matchs";
const show = (query: Record<string, string> = {}, over: Partial<Parameters<typeof MatchesView>[0]> = {}) => render(<MatchesView all={ALL} teams={TEAMS} filters={parseMatchFilters(query)} basePath={BASE} club={{ name: "Club Démo", logoUrl: null }} {...over} />);
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const row = (id: string) => document.querySelector<HTMLAnchorElement>(`a[href="${BASE}/${id}"]`)!;
const hrefs = (name: string | RegExp) => screen.getAllByRole("link", { name }).map((l) => l.getAttribute("href"));

beforeEach(() => {
  // jsdom ne connaît pas le défilement jusqu'à la journée choisie.
  Element.prototype.scrollIntoView = vi.fn();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Relevé de la page Matchs (design-plans/23-matchs.md), passé d'abord sur l'écran d'avant. */
describe("Matchs : rien ne disparaît", () => {
  it("filtres Journée, À venir, Passés ; lieu ; équipe avec recherche", () => {
    show();
    expect(hrefs("À venir")[0]).toBe(`${BASE}?when=upcoming`);
    expect(hrefs("Passés")[0]).toBe(`${BASE}?when=past`);
    fireEvent.click(screen.getByRole("button", { name: /^Lieu/ }));
    expect(screen.getByRole("menuitemradio", { name: "Domicile" }).getAttribute("href")).toBe(`${BASE}?side=home`);
    fireEvent.click(screen.getByRole("button", { name: /^Équipe/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "u15" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["U15 M"]);
    expect(screen.getByRole("option", { name: "U15 M" }).getAttribute("href")).toBe(`${BASE}?team=t15`);
  });

  it("téléphone : bouton Filtres avec le nombre de filtres actifs ; réinitialiser", () => {
    show({ team: "t13", side: "home" });
    expect(screen.getByRole("button", { name: "Filtres (2 actifs)" })).toBeTruthy();
    expect(hrefs("Réinitialiser")).toContain(BASE);
  });

  it("journée : précédente et suivante sautent les journées vides, liste de la saison avec les nombres", () => {
    show();
    expect(hrefs("Journée précédente")).toEqual([`${BASE}?weekend=2026-12-12`]);
    expect(hrefs("Journée suivante")).toEqual([`${BASE}?weekend=2027-01-09`]);
    fireEvent.click(screen.getByRole("button", { name: /4 matchs · cette semaine/ }));
    const list = screen.getByRole("listbox", { name: "Journées de la saison" });
    expect(within(list).getAllByRole("option")).toHaveLength(3);
    expect(list.textContent).toContain("Cette semaine");
    expect(list.textContent).toContain("2 matchs");
  });

  it("autre journée : retour à cette semaine", () => {
    show({ weekend: "2027-01-09" });
    expect(hrefs("Cette semaine")).toEqual([BASE]);
  });

  it("à domicile : par gymnase, nombre de matchs, jour par jour, dans l'ordre des heures", () => {
    show();
    const clavel = screen.getByRole("region", { name: "Gymnase Maurice Clavel" });
    expect((clavel.textContent ?? "").replace(/\s+/g, " ")).toMatch(/2 matchs.*Samedi 26 décembre.*14:00.*U13 F.*Agde.*Dimanche 27 décembre.*11:00.*U15 M.*Lunel/);
    expect(screen.getByRole("region", { name: /Complexe sportif du Lido/i }).textContent).toContain("1 match");
    expect(text()).toContain("À domicile 3");
  });

  it("à l'extérieur : « Sur la route », « à … » et la salle de chaque match", () => {
    show();
    const road = screen.getByRole("region", { name: "Sur la route" });
    for (const part of ["16:00", "U15 M", "à Ganges", "Halle de Ganges"]) expect(road.textContent).toContain(part);
    expect(text()).toContain("À l'extérieur 1");
  });

  it("chaque ligne ouvre le match, avec un nom complet pour les lecteurs d'écran", () => {
    show();
    expect(row("a").getAttribute("aria-label")).toContain("U13 F contre Agde à 14:00");
  });

  it("matchs passés : les plus récents d'abord, score du club d'abord, V, D ou N, nombre", () => {
    show({ when: "past" });
    expect(text()).toContain("2 matchs · passés");
    expect(text()).toContain("Week-end du 12 au 13 décembre");
    expect(text()).toContain("2 matchs · 1 à domicile");
    expect(row("p").textContent).toContain("41–35");
    expect(row("p").textContent).toContain("Victoire");
    expect(row("q").textContent).toContain("52–60");
    expect(row("q").textContent).toContain("Défaite");
  });

  it("à venir : un titre par week-end", () => {
    show({ when: "upcoming" });
    expect(text()).toContain("5 matchs · à venir");
    expect(text()).toMatch(/Week-end du 26 au 27 décembre.*Week-end du 9 au 10 janvier/);
  });

  it("filtre par équipe et par lieu", () => {
    show({ team: "t13" });
    expect(row("a")).toBeTruthy();
    expect(row("b")).toBeNull();
    cleanup();
    show({ side: "away" });
    expect(row("d")).toBeTruthy();
    expect(row("a")).toBeNull();
  });

  it("journée vide : expliquée, « Voir la journée suivante »", () => {
    show({ weekend: "2026-12-19" });
    expect(text()).toContain("Aucun match cette journée");
    expect(hrefs("Voir la journée suivante")).toEqual([BASE]);
  });

  it("aucun match ne correspond : réinitialiser", () => {
    show({ when: "past", side: "away", team: "t13" });
    expect(text()).toContain("Aucun match ne correspond");
    expect(hrefs("Réinitialiser les filtres")).toEqual([BASE]);
  });
});
