// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import { RosterBoard } from "./RosterBoard";

/** Relevé de la page Joueurs (design-plans/28-joueurs.md) : un test par ligne, passé d'abord sur l'écran d'avant. */
const api = vi.hoisted(() => ({ updateProfile: vi.fn(), autoAssignTeams: vi.fn(), remove: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const team = (id: string, name: string, sexe: "M" | "F" | null = null) => ({ id, name, sexe, active: true }) as unknown as TeamDto;
const TEAMS = [team("t11", "U11"), team("t13", "U13", "F")];
const person = (id: string, firstName: string, over: Partial<LicencieDto> = {}) =>
  ({ id, firstName, lastName: "EXEMPLE", licenseNumber: `VT${id}`, teamId: "t11", active: true, photoUrl: null, email: "a@b.test", categoryLabel: "U11", sexe: "M", publicAdmin: false, publicCoach: false, publicCoordinator: false, coachedTeamIds: [], extraTeamIds: [], ...over }) as LicencieDto;
const PEOPLE = [person("p1", "Lina"), person("p2", "Noa", { teamId: "t13", active: false }), person("p3", "Sacha", { teamId: null }), person("p4", "Alix", { publicCoach: true, publicAdmin: true, publicCoordinator: true, coachedTeamIds: ["t13"] })];

function mount(isAdmin = true, people = PEOPLE, notInFbiIds?: string[]) {
  return render(<RosterBoard clubId="c" clubSlug="demo" licencies={people} teams={TEAMS} isAdmin={isAdmin} notInFbiIds={notInFbiIds} />);
}
function show(isAdmin = true, people = PEOPLE) {
  mount(isAdmin, people);
  // Une fois les équipes réductibles (lot 2), on les ouvre toutes.
  const openAll = screen.queryByRole("button", { name: "Tout ouvrir" });
  if (openAll) fireEvent.click(openAll);
}
const region = (name: RegExp) => screen.getByRole("region", { name });
const row = (name: string) => screen.getByText(name).closest("li")!;

beforeEach(() => {
  window.sessionStorage.clear();
  for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

describe("Page Joueurs : rien ne disparaît", () => {
  it("chaque équipe avec son nombre, et « Sans équipe »", () => {
    show();
    expect(within(region(/^U11/)).getByText("2")).toBeTruthy();
    expect(within(region(/^U13/)).getByText("1")).toBeTruthy();
    expect(within(region(/^Sans équipe/)).getByText("EXEMPLE Sacha")).toBeTruthy();
  });

  it("ligne : fiche, n° de licence, catégorie, sexe, inactif, rôles et équipe coachée", () => {
    show();
    expect(within(row("EXEMPLE Lina")).getByRole("link").getAttribute("href")).toBe("/c/demo/joueurs/p1");
    expect(row("EXEMPLE Lina").textContent).toContain("VTp1 · U11 · M");
    expect(row("EXEMPLE Noa").textContent).toContain("Inactif·ve");
    for (const text of ["Admin", "Coach", "U13", "Coordinateur"]) expect(row("EXEMPLE Alix").textContent).toContain(text);
  });

  it("recherche par nom ou n° de licence ; numéros masqués expliqués", () => {
    show();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "vtp2" } });
    expect(screen.getByText("EXEMPLE Noa")).toBeTruthy();
    expect(screen.queryByText("EXEMPLE Lina")).toBeNull();
    cleanup();
    show(false, [person("p9", "Eden", { licenseNumber: null, sensitiveHidden: true })]);
    expect(screen.getByText(/n° de licence de certaines fiches est masqué/)).toBeTruthy();
  });

  it("changer d'équipe par la liste, ou en glissant la carte ; retour en arrière si l'API refuse", async () => {
    show();
    fireEvent.change(within(row("EXEMPLE Lina")).getByRole("combobox"), { target: { value: "t13" } });
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { teamId: "t13" }));
    expect(within(region(/^U13/)).getByText("EXEMPLE Lina")).toBeTruthy();
    api.updateProfile.mockRejectedValue(new Error("panne"));
    fireEvent.dragStart(row("EXEMPLE Sacha"));
    fireEvent.drop(region(/^U13/));
    await waitFor(() => expect(api.updateProfile).toHaveBeenLastCalledWith("c", "p3", { teamId: "t13" }));
    expect(await screen.findByText("Déplacement impossible.")).toBeTruthy();
    expect(within(region(/^Sans équipe/)).getByText("EXEMPLE Sacha")).toBeTruthy();
  });

  it("supprimer : jamais sans confirmation", async () => {
    show();
    const ask = () => fireEvent.click(within(row("EXEMPLE Lina")).getByRole("button", { name: "Supprimer ce licencié" }));
    ask();
    fireEvent.click(within(row("EXEMPLE Lina")).getByRole("button", { name: "Annuler" }));
    expect(api.remove).not.toHaveBeenCalled();
    ask();
    fireEvent.click(within(row("EXEMPLE Lina")).getByRole("button", { name: "Confirmer" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("c", "p1"));
  });

  it("répartir automatiquement, avec son résultat", async () => {
    api.autoAssignTeams.mockResolvedValue({ total: 2, assigned: 1, skipped: 1 });
    show();
    fireEvent.click(screen.getByRole("button", { name: /Répartir automatiquement/ }));
    expect(await screen.findByText(/1 licencié·e·s affecté·e·s automatiquement sur 2/)).toBeTruthy();
  });

  it("membre du club : la liste, aucune action", () => {
    show(false);
    expect(screen.getByText("EXEMPLE Lina")).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Supprimer|Répartir|rôle|Rôles/ })).toBeNull();
  });
});

describe("Page Joueurs : rôles (plan 28)", () => {
  it("un seul bouton « Rôles » ; la ligne montre aussitôt le nouveau rôle", async () => {
    show();
    fireEvent.click(within(row("EXEMPLE Lina")).getByRole("button", { name: "Équipes et rôles : EXEMPLE Lina" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /^Coach/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Équipes coachées" })).getByRole("checkbox", { name: /^U11/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await within(row("EXEMPLE Lina")).findByText("Coach U11")).toBeTruthy();
  });

  it("coach déjà nommé sans équipe : signalé sur sa ligne", () => {
    show(true, [person("p1", "Lina", { publicCoach: true })]);
    expect(within(row("EXEMPLE Lina")).getByText("Coach sans équipe")).toBeTruthy();
  });
});

describe("Page Joueurs : équipes réduites et filtres (plan 28)", () => {
  const teamButton = (name: RegExp) => within(region(name)).getAllByRole("button")[0]!;
  const chips = () => within(screen.getByRole("group", { name: "Filtrer les joueurs" })).getAllByRole("button").map((b) => b.textContent);
  const CLUB = [
    person("p1", "Lina", { reachable: true }),
    person("p2", "Noa", { teamId: "t13", reachable: false }),
    person("p3", "Sacha", { teamId: null, email: null, reachable: false }),
    person("p4", "Alix", { publicCoach: true, coachedTeamIds: ["t13"], reachable: true }),
    person("p5", "Eden", { active: false, email: null, reachable: false, publicCoach: true }),
  ];

  it("à l'arrivée : tout est réduit ; chaque équipe dit son nombre, ses coachs, qui n'est pas connecté", () => {
    mount(true, CLUB);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual(["U11", "U13 (F)", "Sans équipe"]);
    expect(teamButton(/^U13/).textContent).toBe("U13 (F)1Coach : Alix EXEMPLE1 pas connecté");
    // Une fiche inactive ne compte pas parmi les personnes à connecter.
    expect(teamButton(/^U11/).textContent).toBe("U113Aucun coach");
  });

  it("ouvrir, réduire, tout ouvrir, tout réduire", () => {
    mount(true, CLUB);
    fireEvent.click(teamButton(/^U13/));
    expect(teamButton(/^U13/).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Tout ouvrir" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Tout réduire" }));
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("au retour d'une fiche : mêmes équipes ouvertes, y compris celle trouvée par une recherche", () => {
    mount(true, CLUB);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "noa" } });
    fireEvent.click(screen.getByText("EXEMPLE Noa"));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    cleanup();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    window.location.hash = "#joueur-p2";
    mount(true, CLUB);
    expect(scroll.mock.contexts).toEqual([row("EXEMPLE Noa")]);
    window.location.hash = "";
    expect(row("EXEMPLE Noa").id).toBe("joueur-p2");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("recherche : ouvre les équipes concernées, « 1 sur 3 » ; l'effacer remet tout réduit ; personne : on le dit", () => {
    mount(true, CLUB);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "lina" } });
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(teamButton(/^U11/).textContent).toContain("1 sur 3");
    fireEvent.click(teamButton(/^U11/));
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Voir tout le monde" }));
    expect(screen.getAllByRole("region")).toHaveLength(3);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("filtres avec leur nombre, sans les zéros ; « Plus dans FBI » donne les noms", () => {
    mount(true, CLUB, ["p1", "p5", "supprimee"]);
    expect(chips()).toEqual(["Tous 5", "Pas connectés 2", "Sans email 1", "Sans équipe 1", "Coachs 1", "Plus dans FBI 1"]);
    fireEvent.click(screen.getByRole("button", { name: /^Plus dans FBI/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(row("EXEMPLE Lina").textContent).toContain("Plus dans FBI");
    cleanup();
    window.sessionStorage.clear();
    mount(true, CLUB);
    expect(chips()).not.toContain("Plus dans FBI 0");
  });

  it("API pas encore à jour : ni pastille, ni filtre « Pas connectés »", () => {
    mount(true, PEOPLE);
    expect(chips().some((c) => c?.startsWith("Pas connectés"))).toBe(false);
    expect(screen.queryByText(/pas connecté/i)).toBeNull();
  });

  it("glisser sur une équipe réduite", async () => {
    mount(true, CLUB);
    fireEvent.click(teamButton(/^U11/));
    fireEvent.dragStart(row("EXEMPLE Lina"));
    fireEvent.drop(region(/^U13/));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { teamId: "t13" }));
    expect(teamButton(/^U13/).textContent).toContain("U13 (F)2");
  });

  it("membre du club : équipes réductibles et recherche, sans filtre", () => {
    mount(false, CLUB.map((l) => ({ ...l, reachable: undefined, email: null })));
    expect(screen.queryByRole("group", { name: "Filtrer les joueurs" })).toBeNull();
    expect(screen.queryByText(/pas connecté|Répartir/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Tout ouvrir" })).toBeTruthy();
  });
});
