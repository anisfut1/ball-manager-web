// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import { AddPersonButton } from "./AddPersonButton";
import type { PublicRoles } from "./public-roles";
import { RolesSheet } from "./RolesSheet";
import { roleWords } from "./role-words";

const api = vi.hoisted(() => ({ updateProfile: vi.fn(), create: vi.fn(), refresh: vi.fn(), saved: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const TEAMS = [{ id: "t11", name: "U11", sexe: null }, { id: "t9", name: "U9", sexe: null }, { id: "t13", name: "U13", sexe: "F" }] as unknown as TeamDto[];
const NONE: PublicRoles = { publicCoach: false, publicCoordinator: false, publicAdmin: false, coachedTeamIds: [] };
const open = (roles: Partial<PublicRoles> = {}, teams = TEAMS) => {
  render(<RolesSheet clubId="c" licencieId="p1" name="Alix Exemple" roles={{ ...NONE, ...roles }} playing={{ teamId: null, extraTeamIds: [] }} teams={teams} onClose={vi.fn()} onSaved={api.saved} />);
};
const box = (name: RegExp) => screen.getByRole("checkbox", { name });
const coached = () => within(screen.getByRole("group", { name: "Équipes coachées" }));
const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Enregistrer" });

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue({ firstName: "Alix", lastName: "Exemple" });
});
afterEach(cleanup);

describe("rôles d'une personne", () => {
  it("coach : au moins une équipe, puis tout part en une fois", async () => {
    open();
    expect(save().disabled).toBe(true);
    fireEvent.click(box(/^Coach/));
    expect(screen.getByRole("status").textContent).toContain("Choisissez au moins une équipe");
    expect(save().disabled).toBe(true);
    expect(coached().getAllByRole("button").map((b) => b.textContent)).toEqual(["U9", "U11", "U13 (F)"]);
    fireEvent.click(coached().getByRole("button", { name: /^U13/ }));
    expect(api.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { publicCoach: true, coachedTeamIds: ["t13"] }));
    await waitFor(() => expect(api.saved).toHaveBeenCalled());
  });

  it("admin : confirmation ; refuser ou Échap laisse le panneau ouvert et n'enregistre rien", async () => {
    open();
    fireEvent.click(box(/^Admin/));
    fireEvent.click(save());
    const question = await screen.findByRole("alertdialog", { name: "Donner tous les droits à Alix Exemple ?" });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(question.isConnected).toBe(false));
    expect(screen.getByRole("dialog", { name: "Équipes et rôles" })).toBeTruthy();
    expect(api.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(save());
    fireEvent.click(await screen.findByRole("button", { name: "Nommer admin" }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", expect.objectContaining({ publicAdmin: true })));
  });

  it("déjà admin : pas de nouvelle question ; retirer un rôle est direct", async () => {
    open({ publicAdmin: true, publicCoordinator: true });
    fireEvent.click(box(/^Coordinateur/));
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalled());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("quitter un choix pas enregistré demande ; sans rien changer, non", async () => {
    const onClose = vi.fn();
    render(<RolesSheet clubId="c" licencieId="p1" name="Alix Exemple" roles={{ ...NONE, publicAdmin: true }} playing={{ teamId: null, extraTeamIds: [] }} teams={TEAMS} onClose={onClose} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(box(/^Coordinateur/));
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Quitter sans enregistrer ?" })).getAllByRole("button", { name: "Annuler" }).at(-1)!);
    expect(onClose).toHaveBeenCalledTimes(1);
    // « Admin » n'a pas bougé : il ne repart pas, un autre l'a peut-être retiré entre-temps.
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { publicCoordinator: true }));
  });

  it("échec : message, panneau ouvert, choix gardés", async () => {
    api.updateProfile.mockRejectedValue(new Error("panne"));
    open();
    fireEvent.click(box(/^Coordinateur/));
    fireEvent.click(save());
    expect(await screen.findByText("Modification impossible.")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /^Coordinateur/ }).checked).toBe(true);
  });

  it("en mots : ses équipes et ses rôles ; un coach sans équipe se signale à part", () => {
    expect(roleWords({ ...NONE, publicCoach: true, publicCoordinator: true, publicAdmin: true, coachedTeamIds: ["t13"] }, TEAMS)).toEqual(["Coach U13 (F)", "Coordinateur", "Admin"]);
    expect(roleWords({ ...NONE, publicCoach: true, coachedTeamIds: ["disparue"] }, TEAMS)).toEqual([]);
  });
});

describe("ajouter une personne", () => {
  it("coach coché d'avance : une équipe est demandée avant d'ajouter", async () => {
    render(<AddPersonButton clubId="c" teams={TEAMS} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une personne" }));
    fireEvent.change(screen.getByLabelText(/^Prénom/), { target: { value: "Alix" } });
    fireEvent.change(screen.getByLabelText(/^Nom/), { target: { value: "Exemple" } });
    const add = screen.getByRole<HTMLButtonElement>("button", { name: "Ajouter" });
    expect(add.disabled).toBe(true);
    fireEvent.click(coached().getByRole("button", { name: /^U9/ }));
    expect(add.disabled).toBe(false);
    fireEvent.click(add);
    await waitFor(() => expect(api.create).toHaveBeenCalledWith("c", expect.objectContaining({ publicCoach: true, coachedTeamIds: ["t9"] })));
  });
});
