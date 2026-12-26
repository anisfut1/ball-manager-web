// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamDto } from "@/lib/api/clubs";
import { AddPersonButton } from "./AddPersonButton";
import type { PublicRoles } from "./public-roles";
import { RolesCard } from "./RolesCard";

const api = vi.hoisted(() => ({ updateProfile: vi.fn(), create: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const TEAMS = [{ id: "t11", name: "U11", sexe: null }, { id: "t9", name: "U9", sexe: null }, { id: "t13", name: "U13", sexe: "F" }] as unknown as TeamDto[];
const NONE: PublicRoles = { publicCoach: false, publicCoordinator: false, publicAdmin: false, coachedTeamIds: [] };
const open = (roles: Partial<PublicRoles> = {}, teams = TEAMS) => {
  render(<RolesCard clubId="c" licencieId="p1" name="Alix Exemple" roles={{ ...NONE, ...roles }} playing={{ teamId: null, extraTeamIds: [] }} teams={teams} />);
  fireEvent.click(screen.getByRole("button", { name: "Modifier" }));
};
const box = (name: RegExp) => screen.getAllByRole("checkbox", { name }).at(-1)!; // les équipes coachées suivent les équipes jouées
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
    expect(screen.getByRole("status").textContent).toContain("Cochez au moins une équipe");
    expect(save().disabled).toBe(true);
    expect(within(screen.getByRole("group", { name: "Équipes coachées" })).getAllByRole("checkbox").map((c) => c.closest("label")?.textContent)).toEqual(["U9", "U11", "U13 (F)"]);
    fireEvent.click(box(/^U13 \(F\)/));
    expect(api.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(save());
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { publicCoach: true, publicCoordinator: false, publicAdmin: false, coachedTeamIds: ["t13"] }));
    await waitFor(() => expect(api.refresh).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("admin : confirmation ; refuser ou Échap laisse le panneau ouvert et n'enregistre rien", async () => {
    open();
    fireEvent.click(box(/^Admin/));
    fireEvent.click(save());
    const question = await screen.findByRole("alertdialog", { name: "Donner tous les droits à Alix Exemple ?" });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(question.isConnected).toBe(false));
    expect(screen.getByRole("dialog", { name: "Équipes et rôles : Alix Exemple" })).toBeTruthy();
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

  it("échec : message, panneau ouvert, choix gardés", async () => {
    api.updateProfile.mockRejectedValue(new Error("panne"));
    open();
    fireEvent.click(box(/^Coordinateur/));
    fireEvent.click(save());
    expect(await screen.findByText("Modification impossible.")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /^Coordinateur/ }).checked).toBe(true);
  });

  it("carte : badges, coach sans équipe signalé (même si son équipe n'existe plus), aucun rôle", () => {
    render(<RolesCard clubId="c" licencieId="p1" name="A" roles={{ ...NONE, publicCoach: true, coachedTeamIds: ["t13"] }} playing={{ teamId: "t11", extraTeamIds: ["t13"] }} teams={TEAMS} />);
    expect(screen.getByText("Coach U13 (F)")).toBeTruthy();
    cleanup();
    render(<RolesCard clubId="c" licencieId="p1" name="A" roles={{ ...NONE, publicCoach: true, coachedTeamIds: ["disparue"] }} playing={{ teamId: "t11", extraTeamIds: ["t13"] }} teams={TEAMS} />);
    expect(screen.getByText("Coach sans équipe")).toBeTruthy();
    cleanup();
    render(<RolesCard clubId="c" licencieId="p1" name="A" roles={NONE} playing={{ teamId: "t11", extraTeamIds: ["t13"] }} teams={TEAMS} />);
    expect(screen.getByText(/Aucun rôle/)).toBeTruthy();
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
    fireEvent.click(box(/^U9/));
    expect(add.disabled).toBe(false);
    fireEvent.click(add);
    await waitFor(() => expect(api.create).toHaveBeenCalledWith("c", expect.objectContaining({ publicCoach: true, coachedTeamIds: ["t9"] })));
  });
});
