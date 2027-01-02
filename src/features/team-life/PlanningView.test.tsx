// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanningEventDto } from "@/lib/api/teamLife";
import { PlanningView } from "./PlanningView";
import { PublicPlanningApp } from "./PublicPlanningApp";

const mocks = vi.hoisted(() => ({ planning: vi.fn(), actionCenter: vi.fn(), tokens: ["as:lina"] as string[] }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/lib/api/teamLife", () => ({ publicTeamLife: { planning: mocks.planning, actionCenter: mocks.actionCenter } }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => mocks.tokens }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: { token: mocks.tokens[0] } }) }));

const U13 = { id: "t13", name: "U13 F" };
const U15 = { id: "t15", name: "U15 M" };
const event = (id: string, over: Partial<PlanningEventDto> = {}): PlanningEventDto => ({ kind: "MATCH", id, team: U13, startsAt: "2026-12-26T13:00:00.000Z", endsAt: null, title: "LUNEL", isHome: true, location: "GYMNASE CLAVEL", locationAddress: null, cancelReason: null, status: "scheduled", ...over });
const training = event("e", { kind: "TRAINING", title: "Entraînement", startsAt: "2026-12-22T17:00:00.000Z", endsAt: "2026-12-22T18:30:00.000Z", isHome: null, location: "Gymnase Clavel" });
const teams = [U13, U15];
const show = (events: PlanningEventDto[], props: Partial<Parameters<typeof PlanningView>[0]> = {}) => {
  const load = vi.fn<Parameters<typeof PlanningView>[0]["load"]>().mockResolvedValue({ from: "", to: "", events });
  render(<PlanningView timezone="Europe/Paris" load={load} matchHref={(id) => `/matchs/${id}`} {...props} />);
  return load;
};

beforeEach(() => {
  // Vendredi 25 décembre 2026 ; seule la date est figée.
  vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00.000Z"), toFake: ["Date"] });
  window.history.replaceState(null, "", "/planning");
  mocks.tokens = ["as:lina"];
  mocks.planning.mockReset().mockResolvedValue({ from: "", to: "", events: [event("m"), event("n", { team: U15 }), training] });
  mocks.actionCenter.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Planning : ce qui ne change pas", () => {
  it("semaine, filtres, jour, heures, équipe, lieu et liens", async () => {
    show([training, event("m")], { teams, trainingHref: (e) => `/seance/${e.id}` });
    expect((await screen.findByRole("link", { name: /Match contre Lunel/ })).getAttribute("href")).toBe("/matchs/m");
    const row = screen.getByRole("link", { name: /Entraînement/ });
    expect(row.getAttribute("href")).toBe("/seance/e");
    for (const part of ["18:00", "19:30", "U13 F", "Gymnase Clavel"]) expect(row.textContent).toContain(part);
    expect(screen.getByText("Cette semaine")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Mardi 22 décembre" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Matchs" }));
    expect(screen.queryByRole("link", { name: /Entraînement/ })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Équipe" })).toBeTruthy();
  });

  it("annulé : badge, heure et titre barrés", async () => {
    show([event("m", { status: "cancelled" })]);
    expect(await screen.findByText("Annulé")).toBeTruthy();
    expect(screen.getByText("14:00").className).toContain("line-through");
    expect(screen.getByText("Match contre Lunel").className).toContain("line-through");
  });
});

describe("Planning : défauts corrigés (plan 24)", () => {
  it("un match reporté ne ressemble pas à un match maintenu", async () => {
    show([event("m", { status: "postponed" }), event("ok", { startsAt: "2026-12-26T15:00:00.000Z" })]);
    expect(await screen.findByText("Reporté")).toBeTruthy();
    expect(screen.getByText("14:00").className).toContain("line-through");
    expect(screen.getByText("16:00").className).not.toContain("line-through");
  });

  it("un forfait est signalé, son heure n'est pas barrée", async () => {
    show([event("m", { status: "forfeit" })]);
    expect(await screen.findByText("Forfait")).toBeTruthy();
    expect(screen.getByText("14:00").className).not.toContain("line-through");
  });

  it("retour depuis un match : même semaine, mêmes filtres", async () => {
    const load = show([event("m")], { teams });
    await screen.findByText("Match contre Lunel");
    fireEvent.click(screen.getByRole("button", { name: "Semaine suivante" }));
    fireEvent.click(screen.getByRole("button", { name: "Semaine suivante" }));
    fireEvent.click(screen.getByRole("radio", { name: "Matchs" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Équipe" }), { target: { value: "t15" } });
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ from: "2027-01-03T23:00:00.000Z", teamId: "t15" }));
    cleanup();
    const again = show([event("m")], { teams });
    expect(await screen.findByText("Semaine du 4 janvier")).toBeTruthy();
    expect(again).toHaveBeenCalledWith(expect.objectContaining({ from: "2027-01-03T23:00:00.000Z", teamId: "t15" }));
    expect(screen.getByRole("radio", { name: "Matchs" }).getAttribute("aria-checked")).toBe("true");
    // Revenu à la semaine en cours sans filtre : adresse d'origine.
    fireEvent.click(screen.getByRole("button", { name: "Semaine précédente" }));
    fireEvent.click(screen.getByRole("button", { name: "Semaine précédente" }));
    fireEvent.click(screen.getByRole("radio", { name: "Tout" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Équipe" }), { target: { value: "" } });
    expect(window.location.search).toBe("");
  });

  it("garde les autres paramètres de l'adresse (onglet de la page Équipe), ignore une valeur invalide", async () => {
    window.history.replaceState(null, "", "/equipes/t13?vue=planning&semaine=n-importe&equipe=inconnue&type=X");
    const load = show([event("m")], { teams });
    expect(await screen.findByText("Cette semaine")).toBeTruthy();
    expect(load).toHaveBeenCalledWith(expect.objectContaining({ teamId: undefined }));
    fireEvent.click(screen.getByRole("button", { name: "Semaine suivante" }));
    expect(window.location.search).toContain("vue=planning");
    expect(window.location.search).toContain("semaine=2026-12-28");
  });
});

describe("Planning : adversaire et filtre", () => {
  it("« à » en déplacement ; adversaire inconnu, jamais « Match contre Match »", async () => {
    show([event("a", { isHome: false }), event("b", { title: "Match" })]);
    expect(await screen.findByText("Match à Lunel")).toBeTruthy();
    expect(screen.getByText("Match, adversaire à confirmer")).toBeTruthy();
  });

  it("vide à cause du filtre : « Tout afficher » ; vide tout court : rien à toucher", async () => {
    show([training]);
    await screen.findByText("Entraînement");
    fireEvent.click(screen.getByRole("radio", { name: "Matchs" }));
    fireEvent.click(screen.getByRole("button", { name: "Tout afficher" }));
    expect(screen.getByText("Entraînement")).toBeTruthy();
    cleanup();
    show([]);
    await screen.findByText("Rien de prévu cette semaine");
    expect(screen.queryByRole("button", { name: "Tout afficher" })).toBeNull();
  });
});

describe("Planning : panne", () => {
  it("« Réessayer » recharge la même semaine", async () => {
    const load = vi.fn<Parameters<typeof PlanningView>[0]["load"]>().mockRejectedValueOnce(new Error("réseau")).mockResolvedValue({ from: "", to: "", events: [training] });
    render(<PlanningView timezone="Europe/Paris" load={load} matchHref={(id) => id} />);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Entraînement")).toBeTruthy();
    expect(load.mock.calls[1]).toEqual(load.mock.calls[0]);
  });
});

describe("Planning public : pour qui", () => {
  const person = (firstName: string, team: typeof U13 | null, coachTeams: (typeof U13)[] = []) => ({ firstName, team, playerTeams: team ? [team] : [], coachTeams });
  const page = () => render(<PublicPlanningApp clubSlug="demo" club={{ name: "Club Démo", timezone: "Europe/Paris" }} />);
  const row = (id: string) => document.querySelector<HTMLElement>(`a[href="/public/demo/matchs/${id}"]`)!;

  it("plusieurs personnes : le prénom à côté de l'équipe, joueur ou coach", async () => {
    mocks.tokens = ["as:lina", "as:adam", "as:alix"];
    mocks.actionCenter.mockResolvedValue({ people: [person("Lina", U13), person("Adam", U15), person("Alix", null, [U13])] });
    page();
    await waitFor(() => expect(within(row("m")).getByText("U13 F (Lina, Alix)")).toBeTruthy());
    expect(within(row("n")).getByText("U15 M (Adam)")).toBeTruthy();
  });

  it("une seule personne : rien de plus, aucun appel en plus", async () => {
    page();
    await screen.findByText("Entraînement");
    expect(within(row("m")).getByText("U13 F")).toBeTruthy();
    expect(mocks.actionCenter).not.toHaveBeenCalled();
  });

  it("prénoms indisponibles : le planning s'affiche quand même", async () => {
    mocks.tokens = ["as:lina", "as:adam"];
    mocks.actionCenter.mockRejectedValue(new Error("panne"));
    page();
    await screen.findByText("Entraînement");
    expect(within(row("m")).getByText("U13 F")).toBeTruthy();
  });
});
