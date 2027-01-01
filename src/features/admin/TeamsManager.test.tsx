// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";

const { createTeam, updateTeam, deleteTeam, refresh } = vi.hoisted(() => ({ createTeam: vi.fn(), updateTeam: vi.fn(), deleteTeam: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/equipes", { refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { clubs: { createTeam, updateTeam, deleteTeam } } }));

import { TeamsManager } from "./TeamsManager";

const team = (name: string, over: Partial<TeamDto> = {}): TeamDto => ({ id: name, name, category: "U15", sexe: "F", numeroEquipe: "1", active: true, ...over });
const show = (...teams: TeamDto[]) => render(<TeamsManager clubId="club-1" teams={teams} deletableIds={["Vide"]} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const WARNING = "La FFBB ne reconnaîtra plus cette équipe";

beforeEach(() => {
  window.history.replaceState(null, "", "/equipes");
  vi.resetAllMocks();
  createTeam.mockResolvedValue({});
  updateTeam.mockResolvedValue({});
});
afterEach(cleanup);

describe("TeamsManager", () => {
  it("ordre naturel ; les désactivées dans leur vue, qui n'existe que s'il y en a", () => {
    show(team("U18 M"), team("U9"), team("U20", { active: false }), team("U11 M 2"));
    const names = () => within(screen.getByRole("list")).getAllByRole("button").map((b) => b.querySelector(".font-semibold")?.textContent);
    expect(names()).toEqual(["U9", "U11 M 2", "U18 M"]);
    fireEvent.click(screen.getByRole("radio", { name: "Désactivées" }));
    expect(names()).toEqual(["U20"]);
    cleanup();
    show(team("U9"));
    expect(screen.queryByRole("radio")).toBeNull();
    expect(names()).toEqual(["U9"]);
  });

  it("équipe demandée par l'adresse : son panneau est ouvert", () => {
    render(<TeamsManager clubId="club-1" teams={[team("U15 F")]} deletableIds={[]} open="U15 F" />);
    expect(screen.getByRole("dialog", { name: "U15 F" })).toBeTruthy();
  });

  it("signale seulement les équipes sans catégorie", () => {
    show(team("U15 F"), team("U9", { category: null, sexe: null, numeroEquipe: null }));
    expect(screen.getAllByText("À compléter")).toHaveLength(1);
    expect(screen.getByText("U15, féminine, équipe 1")).toBeTruthy();
  });

  it("crée une équipe, catégorie en majuscules", async () => {
    show();
    click("Ajouter une équipe");
    click("Ajouter");
    expect(await screen.findByText("Donnez un nom à l'équipe.")).toBeTruthy();
    fill(/^Nom/, " U15 M ");
    fill(/^Catégorie/, "u15");
    fill(/^Sexe/, "M");
    fill(/^Numéro/, "1");
    expect(screen.queryByText(WARNING)).toBeNull();
    click("Ajouter");
    expect(await screen.findByText("U15 M ajoutée")).toBeTruthy();
    expect(createTeam).toHaveBeenCalledExactlyOnceWith("club-1", { name: "U15 M", category: "U15", sexe: "M", numeroEquipe: "1" });
    expect(refresh).toHaveBeenCalled();
  });

  it("renommer n'avertit pas ; reclasser avertit, et l'avertissement disparaît si on revient en arrière", async () => {
    show(team("U15 F"));
    click(/U15 F/);
    fill(/^Nom/, "Cadettes");
    expect(screen.queryByText(WARNING)).toBeNull();
    fill(/^Numéro/, "2");
    expect(screen.getByText(WARNING)).toBeTruthy();
    fill(/^Numéro/, "1");
    expect(screen.queryByText(WARNING)).toBeNull();
    click("Enregistrer");
    await waitFor(() => expect(updateTeam).toHaveBeenCalledWith("club-1", "U15 F", { name: "Cadettes" }));
    // La liste relue n'est pas encore là : jamais l'ancien nom juste après « enregistrée ».
    expect(screen.getByRole("button", { name: /^Cadettes/ })).toBeTruthy();
  });

  it("compléter une équipe sans catégorie n'avertit pas", () => {
    show(team("U9", { category: null, sexe: null, numeroEquipe: null }));
    click(/U9/);
    fill(/^Catégorie/, "U9");
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it("doublon refusé : le message de l'API, et la saisie reste", async () => {
    createTeam.mockRejectedValue(new ApiError(409, "TEAM_ALREADY_EXISTS", "L'équipe U15 F a déjà cette catégorie, ce sexe et ce numéro."));
    show();
    click("Ajouter une équipe");
    fill(/^Nom/, "Copie");
    click("Ajouter");
    expect(await screen.findByText(/L'équipe U15 F a déjà/)).toBeTruthy();
    expect((screen.getByLabelText(/^Nom/) as HTMLInputElement).value).toBe("Copie");
  });

  it("« Supprimer » seulement sur une équipe vide, après confirmation", async () => {
    deleteTeam.mockResolvedValue(undefined);
    show(team("U15 F"), team("Vide"));
    click("Ajouter une équipe");
    expect(screen.queryByRole("button", { name: "Supprimer l'équipe" })).toBeNull();
    click("Annuler");
    click(/U15 F/);
    expect(screen.queryByRole("button", { name: "Supprimer l'équipe" })).toBeNull();
    click("Annuler");
    click(/Vide/);
    click("Supprimer l'équipe");
    expect(await screen.findByText("Supprimer Vide ?")).toBeTruthy();
    expect(deleteTeam).not.toHaveBeenCalled();
    click("Supprimer Vide");
    expect(await screen.findByText("Vide supprimée")).toBeTruthy();
    expect(deleteTeam).toHaveBeenCalledExactlyOnceWith("club-1", "Vide");
    expect(refresh).toHaveBeenCalled();
  });

  it("Échap annule la confirmation, pas le panneau ; un refus de l'API s'affiche", async () => {
    deleteTeam.mockRejectedValue(new ApiError(409, "TEAM_NOT_EMPTY", "Cette équipe n'est pas vide : elle ne peut pas être supprimée."));
    show(team("Vide"));
    click(/Vide/);
    click("Supprimer l'équipe");
    fireEvent.keyDown(await screen.findByRole("alertdialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(deleteTeam).not.toHaveBeenCalled();
    await waitFor(() => expect((screen.getByRole("button", { name: "Supprimer l'équipe" }) as HTMLButtonElement).disabled).toBe(false));
    click("Supprimer l'équipe");
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer Vide" }));
    expect(await screen.findByText(/n'est pas vide/)).toBeTruthy();
    expect(screen.getByLabelText(/^Nom/)).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});
