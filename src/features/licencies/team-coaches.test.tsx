// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import { RosterBoard } from "./RosterBoard";

/** Plusieurs coachs par équipe, plusieurs équipes par coach (demande du club, 2026-12-25). Données fictives. */
const api = vi.hoisted(() => ({ updateProfile: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const TEAMS = [{ id: "t11", name: "U11", sexe: null, active: true }, { id: "t13", name: "U13", sexe: "F", active: true }] as unknown as TeamDto[];
const person = (id: string, firstName: string, over: Partial<LicencieDto> = {}) =>
  ({ id, firstName, lastName: "Exemple", licenseNumber: null, teamId: "t11", active: true, photoUrl: null, email: "a@b.test", categoryLabel: null, sexe: null, publicAdmin: false, publicCoach: false, publicCoordinator: false, coachedTeamIds: [], extraTeamIds: [], ...over }) as LicencieDto;
const PEOPLE = [person("p1", "Alix", { publicCoach: true, coachedTeamIds: ["t11", "t13"] }), person("p2", "Dany", { publicCoach: true, coachedTeamIds: ["t11"] }), person("p3", "Noa"), person("p4", "Parti", { active: false })];

const open = (isAdmin = true) => {
  render(<RosterBoard clubId="c" clubSlug="demo" licencies={PEOPLE} teams={TEAMS} isAdmin={isAdmin} />);
  const button = screen.queryByRole("button", { name: "Coachs : U13 (F)" });
  if (button) fireEvent.click(button);
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const coaches = () => within(screen.getByRole("region", { name: "Coachs de l'équipe" }));
const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Enregistrer" });

beforeEach(() => {
  api.updateProfile.mockReset().mockResolvedValue({});
  api.refresh.mockReset();
  sessionStorage.clear();
});
afterEach(cleanup);

describe("coachs d'une équipe", () => {
  it("ajouter un deuxième coach : il garde ses autres équipes, les autres coachs ne changent pas", async () => {
    open();
    expect(coaches().getByText("Alix Exemple")).toBeTruthy();
    expect(coaches().getByText("Coache aussi U11")).toBeTruthy();
    expect(save().disabled).toBe(true);
    click("Ajouter Dany Exemple");
    expect(coaches().getByText("Dany Exemple")).toBeTruthy();
    expect(api.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(save());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.updateProfile.mock.calls).toEqual([["c", "p2", { publicCoach: true, coachedTeamIds: ["t11", "t13"] }]]);
    // Les deux équipes ont maintenant les deux coachs.
    expect(screen.getAllByText("Coachs : Alix Exemple, Dany Exemple")).toHaveLength(2);
  });

  it("un coach ajouté ailleurs pendant ce temps n'est jamais retiré ; quitter un changement demande", async () => {
    const board = (people: LicencieDto[]) => <RosterBoard clubId="c" clubSlug="demo" licencies={people} teams={TEAMS} isAdmin />;
    const { rerender } = render(board(PEOPLE));
    click("Coachs : U13 (F)");
    rerender(board(PEOPLE.map((l) => (l.id === "p3" ? { ...l, publicCoach: true, coachedTeamIds: ["t13"] } : l))));
    expect(coaches().getByText("Noa Exemple")).toBeTruthy();
    expect(save().disabled).toBe(true);
    click("Ajouter Dany Exemple");
    click("Annuler");
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Quitter sans enregistrer ?" })).getAllByRole("button", { name: "Annuler" }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile.mock.calls.map((call) => call[1])).toEqual(["p2"]));
  });

  it("nommer quelqu'un qui n'était pas coach, trouvé par son nom ; une fiche inactive n'est pas proposée", async () => {
    open();
    expect(screen.queryByRole("button", { name: "Ajouter Noa Exemple" })).toBeNull();
    const search = screen.getByRole("searchbox", { name: "Chercher une personne à ajouter" });
    fireEvent.change(search, { target: { value: "parti" } });
    expect(screen.getByText(/Personne à ajouter avec ce nom/)).toBeTruthy();
    fireEvent.change(search, { target: { value: "noa" } });
    click("Ajouter Noa Exemple");
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p3", { publicCoach: true, coachedTeamIds: ["t13"] }));
  });

  it("retirer : l'autre équipe reste ; sans autre équipe, le rôle part et c'est annoncé", async () => {
    render(<RosterBoard clubId="c" clubSlug="demo" licencies={PEOPLE} teams={TEAMS} isAdmin />);
    click("Coachs : U11");
    click("Retirer Alix Exemple");
    expect(screen.queryByText(/rôle de coach sera retiré/)).toBeNull();
    click("Retirer Dany Exemple");
    expect(screen.getByText(/Dany Exemple n'aura plus aucune équipe/)).toBeTruthy();
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(2));
    expect(api.updateProfile.mock.calls).toEqual([["c", "p1", { publicCoach: true, coachedTeamIds: ["t13"] }], ["c", "p2", { publicCoach: false, coachedTeamIds: [] }]]);
  });

  it("panne au milieu : le panneau reste ouvert et ne garde que ce qui reste à faire", async () => {
    api.updateProfile.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("réseau"));
    open();
    click("Retirer Alix Exemple");
    click("Ajouter Dany Exemple");
    fireEvent.click(save());
    expect(await screen.findByText(/Dany Exemple : modification impossible/)).toBeTruthy();
    api.updateProfile.mockClear();
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1));
    expect(api.updateProfile).toHaveBeenCalledWith("c", "p2", { publicCoach: true, coachedTeamIds: ["t11", "t13"] });
  });

  it("réservé aux admins ; pas de bouton pour « Sans équipe »", () => {
    open(false);
    expect(screen.queryByRole("button", { name: /^Coachs :/ })).toBeNull();
    cleanup();
    render(<RosterBoard clubId="c" clubSlug="demo" licencies={PEOPLE} teams={TEAMS} isAdmin />);
    expect(screen.getAllByRole("button", { name: /^Coachs :/ })).toHaveLength(2);
  });
});
