// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import type { LicencieDto } from "@/lib/api/licencies";
import { movedTeams } from "./player-teams";
import { RosterBoard } from "./RosterBoard";

/** Un joueur dans plusieurs équipes (demande du club, 2026-12-26). Données fictives. */
const api = vi.hoisted(() => ({ updateProfile: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const TEAMS = ["U11", "U13", "U15"].map((name) => ({ id: name, name, sexe: null, active: true })) as unknown as TeamDto[];
const person = (id: string, firstName: string, over: Partial<LicencieDto> = {}) =>
  ({ id, firstName, lastName: "Exemple", licenseNumber: null, teamId: "U13", extraTeamIds: [], active: true, photoUrl: null, email: "a@b.test", categoryLabel: null, sexe: null, publicAdmin: false, publicCoach: false, publicCoordinator: false, coachedTeamIds: [], ...over }) as LicencieDto;
const PEOPLE = [person("p1", "Lina", { extraTeamIds: ["U15"] }), person("p2", "Noa")];

const show = () => {
  render(<RosterBoard clubId="c" clubSlug="demo" licencies={PEOPLE} teams={TEAMS} isAdmin />);
  fireEvent.click(screen.getByRole("button", { name: "Tout ouvrir" }));
};
const group = (name: string) => within(screen.getByRole("region", { name }));
const sheet = () => within(screen.getByRole("dialog", { name: /^Équipes et rôles/ }));
const played = (name: string) => within(sheet().getByRole("group", { name: "Joue dans" })).getByRole<HTMLInputElement>("checkbox", { name });
const drag = (from: string, name: string, to: string) => {
  fireEvent.dragStart(group(from).getByText(name).closest("li")!);
  fireEvent.drop(screen.getByRole("region", { name: to }));
};

beforeEach(() => {
  api.updateProfile.mockReset().mockResolvedValue({});
  sessionStorage.clear();
});
afterEach(cleanup);

describe("page Joueurs", () => {
  it("une ligne dans chaque équipe, qui rappelle l'autre ; comptée une seule fois dans « Tous »", () => {
    show();
    expect(group("U13").getByText("Aussi en U15")).toBeTruthy();
    expect(group("U15").getByText("Aussi en U13")).toBeTruthy();
    expect(group("U15").getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Tous 2" })).toBeTruthy();
    expect(document.querySelectorAll("#joueur-p1")).toHaveLength(1);
  });

  it("ajouter une équipe : l'autre reste, les rôles ne changent pas", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Équipes et rôles : Exemple Noa" }));
    expect(played("U13").checked).toBe(true);
    expect(sheet().queryByRole("combobox", { name: /Équipe principale/ })).toBeNull();
    fireEvent.click(played("U11"));
    expect(sheet().getByRole<HTMLSelectElement>("combobox", { name: /Équipe principale/ }).value).toBe("U13");
    fireEvent.click(sheet().getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p2", { publicAdmin: false, publicCoach: false, publicCoordinator: false, coachedTeamIds: [], teamId: "U13", extraTeamIds: ["U11"] }));
    await waitFor(() => expect(group("U11").getByText("Exemple Noa")).toBeTruthy());
  });

  it("changer l'équipe principale pour l'autre : elles s'échangent, aucune n'est perdue", async () => {
    show();
    fireEvent.change(group("U13").getByRole("combobox", { name: "Équipe principale de Exemple Lina" }), { target: { value: "U15" } });
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { teamId: "U15", extraTeamIds: ["U13"] }));
  });

  it("glisser depuis la deuxième équipe ne change que celle-ci", async () => {
    show();
    drag("U15", "Exemple Lina", "U11");
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { extraTeamIds: ["U11"] }));
    expect(group("U13").getByText("Exemple Lina")).toBeTruthy();
    expect(group("U15").queryByText("Exemple Lina")).toBeNull();
  });

  it("échec : la personne revient dans ses équipes", async () => {
    api.updateProfile.mockRejectedValue(new Error("réseau"));
    show();
    drag("U15", "Exemple Lina", "Sans équipe");
    await waitFor(() => expect(screen.getByText("Déplacement impossible.")).toBeTruthy());
    expect(group("U15").getByText("Exemple Lina")).toBeTruthy();
  });
});

describe("movedTeams", () => {
  const lina = { teamId: "U13", extraTeamIds: ["U15"] };
  it("principale, autre équipe, retrait, et rien à faire", () => {
    expect(movedTeams(lina, "U13", "U11")).toEqual({ teamId: "U11", extraTeamIds: ["U15"] });
    expect(movedTeams(lina, "U13", null)).toEqual({ teamId: "U15", extraTeamIds: [] });
    expect(movedTeams(lina, "U15", null)).toEqual({ teamId: "U13", extraTeamIds: [] });
    expect(movedTeams(lina, "U15", "U15")).toBeNull();
  });
});
