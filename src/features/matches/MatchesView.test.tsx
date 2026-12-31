// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import type { MatchListItemDto } from "@/lib/api/matches";
import { MatchesView } from "./MatchesView";
import { parseMatchFilters } from "./match-filters";

const identity = vi.hoisted(() => ({ value: null as { token: string } | null, home: vi.fn() }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: identity.value }) }));
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: identity.home }));
const nav = vi.hoisted(() => ({ push: vi.fn(), wide: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));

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
  competitionName: "Départementale", competitionType: "league",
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
const openFilter = (label: string) => fireEvent.click(screen.getByRole("button", { name: `Filtrer : ${label}` }));
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const row = (id: string) => document.querySelector<HTMLAnchorElement>(`a[href="${BASE}/${id}"]`)!;
const hrefs = (name: string | RegExp) => screen.getAllByRole("link", { name }).map((l) => l.getAttribute("href"));

beforeEach(() => {
  // jsdom ne connaît pas le défilement jusqu'à la journée choisie.
  Element.prototype.scrollIntoView = vi.fn();
  nav.push.mockReset();
  nav.wide = true;
  vi.stubGlobal("matchMedia", () => ({ matches: nav.wide }));
  identity.value = null;
  identity.home.mockReset();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Relevé de la page Matchs (design-plans/23-matchs.md), passé d'abord sur l'écran d'avant. */
describe("Matchs : rien ne disparaît", () => {
  it("Journée, À venir, Passés ; un seul bouton de filtre avec le lieu et toutes les équipes", () => {
    show();
    expect(hrefs("À venir")[0]).toBe(`${BASE}?when=upcoming`);
    expect(hrefs("Passés")[0]).toBe(`${BASE}?when=past`);
    openFilter("Toutes les équipes");
    expect(within(screen.getByRole("radiogroup", { name: "Lieu" })).getAllByRole("radio").map((b) => b.textContent)).toEqual(["Tous", "Domicile", "Extérieur"]);
    expect(within(screen.getByRole("group", { name: "Jeunes" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["U13 F2 matchs", "U15 M2 matchs"]);
  });

  it("rien ne change avant « Voir », qui annonce le nombre de matchs", () => {
    show();
    openFilter("Toutes les équipes");
    expect(screen.getByRole("button", { name: "Voir 4 matchs" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^U13 F/ }));
    expect(screen.getByRole("button", { name: "Voir 2 matchs" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^U15 M/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Domicile" }));
    expect(nav.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Voir 3 matchs" }));
    expect(nav.push).toHaveBeenCalledWith(`${BASE}?side=home&team=t13,t15`, { scroll: false });
  });

  it("ordinateur : panneau sous le bouton, Échap ferme et rend le focus ; téléphone : panneau du bas", () => {
    show();
    openFilter("Toutes les équipes");
    const trigger = screen.getByRole("button", { name: "Filtrer : Toutes les équipes" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    nav.wide = false;
    openFilter("Toutes les équipes");
    expect(screen.getByRole("dialog", { name: "Filtrer" }).getAttribute("aria-modal")).toBe("true");
  });

  it("le choix reste écrit sur le bouton, une croix enlève tout et garde la période", () => {
    show({ team: "t13,t15", side: "home", when: "past" });
    expect(screen.getByRole("button", { name: "Filtrer : U13 F et U15 M, domicile" })).toBeTruthy();
    expect(hrefs("Enlever les filtres")).toEqual([`${BASE}?when=past`]);
    cleanup();
    show();
    expect(screen.queryByRole("link", { name: "Enlever les filtres" })).toBeNull();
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
    expect(clavel.textContent).toContain("Domicile, 2 matchs");
  });

  it("à l'extérieur : « à … » et la salle de chaque match", () => {
    show();
    const road = screen.getByRole("region", { name: "À l'extérieur" });
    for (const part of ["16:00", "U15 M", "à Ganges", "Halle de Ganges"]) expect(road.textContent).toContain(part);
    expect(road.textContent).toContain("1 match");
  });

  it("chaque ligne ouvre le match, avec un nom complet pour les lecteurs d'écran", () => {
    show();
    expect(row("a").getAttribute("aria-label")).toContain("U13 F contre Agde à 14:00");
  });

  it("matchs passés : les plus récents d'abord, le club qui reçoit à gauche, V, D ou N, nombre", () => {
    show({ when: "past" });
    expect(text()).toContain("2 matchs · passés");
    expect(text()).toContain("12 et 13 décembre");
    expect(text()).toContain("2 matchs, 1 à domicile");
    expect(row("p").textContent).toContain("41 à 35");
    expect(row("p").textContent).toContain("Victoire");
    expect(row("q").textContent).toContain("60 à 52");
    expect(row("q").textContent).toContain("Défaite");
  });

  it("un seul match : son nombre n'est écrit qu'une fois", () => {
    show({ when: "upcoming" }, { all: ALL.filter((m) => m.id === "n") });
    expect(text().match(/1 match(?! )/g)).toHaveLength(1);
  });

  it("à venir : un titre par week-end", () => {
    show({ when: "upcoming" });
    expect(text()).toContain("5 matchs · à venir");
    expect(text()).toMatch(/26 et 27 décembre.*9 et 10 janvier/);
  });

  it("filtre par équipe, par plusieurs équipes et par lieu", () => {
    show({ team: "t13" });
    expect(row("a")).toBeTruthy();
    expect(row("b")).toBeNull();
    cleanup();
    show({ team: "t13,t15" });
    expect(row("a") && row("b")).toBeTruthy();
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

  it("aucun match ne correspond : tout afficher, sans changer de vue", () => {
    show({ when: "past", side: "away", team: "t13" });
    expect(text()).toContain("Aucun match ne correspond");
    expect(hrefs("Tout afficher")).toEqual([`${BASE}?when=past`]);
  });
});

describe("Matchs : reports, références, équipes (plan 23)", () => {
  const off = [match("r", "U13 F", "AGDE", SAT, { status: "postponed", derogationStatus: "en_cours" }), match("x", "U15 M", "LUNEL", SAT, { status: "cancelled" }), match("f", "U15 M", "GANGES", SAT, { status: "forfeit" }), match("ok", "U13 F", "JACOU", SAT)];

  it("reporté, annulé, forfait : badge, heure barrée, annoncé aux lecteurs d'écran, résumé de la journée", () => {
    show({}, { all: off });
    expect(row("r").textContent).toContain("Reporté");
    expect(row("r").getAttribute("aria-label")).toContain("reporté");
    expect(within(row("r")).getByText("14:00").className).toContain("line-through");
    expect(row("x").textContent).toContain("Annulé");
    // Un forfait garde son horaire : la rencontre est jugée, pas déplacée.
    expect(within(row("f")).getByText("14:00").className).not.toContain("line-through");
    expect(row("ok").textContent).not.toMatch(/Reporté|Annulé|Forfait/);
    expect(text()).toContain("1 match reporté, 1 match annulé, 1 forfait cette journée");
  });

  it("aucun report : aucun bandeau", () => {
    show();
    expect(text()).not.toContain("cette journée");
  });

  it("numéro, journée et compétition ; dérogation pour les administrateurs seulement", () => {
    show({}, { all: off });
    expect(row("ok").textContent).toContain("n° 1502 · J9 · Départementale");
    expect(text()).not.toContain("Dérog");
    cleanup();
    show({}, { all: off, club: { name: "Club Démo", logoUrl: null, showDerogation: true } });
    expect(row("r").textContent).toContain("Dérog en cours");
  });

  it("filtre par équipe : trouve « SM », et distingue les U13 filles des garçons", () => {
    const teams = [team("sm", "SM", "M"), team("uf", "U13", "F"), team("um", "U13", "M"), team("old", "U20", "M", false), team("old2", "U17", "M", false)];
    const all = [match("s", "SM (M)", "AGDE", SAT), match("g", "U13 (F)", "LUNEL", SAT), match("h", "U13 (M)", "JACOU", SAT), match("o", "U20 (M)", "GANGES", SAT)];
    show({ team: "sm" }, { teams, all });
    expect(row("s")).toBeTruthy();
    expect(row("g")).toBeNull();
    openFilter("SM (M)");
    // Une équipe inactive n'est proposée que si elle a joué cette saison.
    expect(["Jeunes", "Seniors et loisir"].flatMap((name) => within(screen.getByRole("group", { name })).getAllByRole("button").map((b) => b.firstChild!.textContent))).toEqual(["U13 (F)", "U13 (M)", "U20 (M)", "SM (M)"]);
  });

  it("« Mes équipes » : celles de la personne reconnue, en tête du panneau", async () => {
    identity.value = { token: "as:l1" };
    identity.home.mockResolvedValue({ teams: [{ id: "t13", name: "U13 F", relation: "COACH" }, { id: "autre", name: "Ancienne", relation: "COACH" }] });
    show({}, { publicClubSlug: "demo" });
    openFilter("Toutes les équipes");
    const mine = await screen.findByRole("group", { name: "Mes équipes" });
    expect(within(mine).getAllByRole("button").map((b) => b.firstChild!.textContent)).toEqual(["U13 F"]);
    expect(within(screen.getByRole("group", { name: "Jeunes" })).getAllByRole("button").map((b) => b.firstChild!.textContent)).toEqual(["U15 M"]);
  });

  it("visiteur, ou espace club : pas de « Mes équipes », aucun appel", () => {
    show({}, { publicClubSlug: "demo" });
    cleanup();
    identity.value = { token: "as:l1" };
    show();
    openFilter("Toutes les équipes");
    expect(screen.queryByRole("group", { name: "Mes équipes" })).toBeNull();
    expect(identity.home).not.toHaveBeenCalled();
  });
});
