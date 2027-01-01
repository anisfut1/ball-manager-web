// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ClubVenueAdminDto, VenueClosureDto } from "@/lib/api/members";

const { createVenueClosure, deleteVenueClosure, updateVenue, refresh } = vi.hoisted(() => ({ refresh: vi.fn(), createVenueClosure: vi.fn(), deleteVenueClosure: vi.fn(), updateVenue: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/gymnases", { refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { members: { createVenueClosure, deleteVenueClosure, updateVenue } } }));

import { VenuesBoard } from "./VenuesBoard";

const VENUES: ClubVenueAdminDto[] = [
  { id: "v1", name: "Clavel", address: null, active: false, sortOrder: 0 },
  { id: "v2", name: "Le Lido", address: null, active: true, sortOrder: 1 },
];
const closure = (over: Partial<VenueClosureDto> = {}): VenueClosureDto => ({ id: "c1", clubVenueId: "v2", venueName: "Le Lido", startDate: "2027-01-09", endDate: "2027-01-09", period: "day", reason: null, conflicts: [], ...over }) as VenueClosureDto;
const CONFLICTS = [
  { kind: "MATCH", id: "m1", startsAt: "2027-01-09T14:00:00Z", teamName: "U15 (F)", opponentName: "Agde" },
  { kind: "TRAINING", id: "t1", startsAt: "2027-01-09T09:00:00Z", teamName: "U9", opponentName: null },
] as VenueClosureDto["conflicts"];
const show = (closures: VenueClosureDto[] | null = [], venues: ClubVenueAdminDto[] | null = VENUES) => render(<VenuesBoard clubId="club-1" clubSlug="club-a" timeZone="Europe/Paris" venues={venues} closures={closures} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/gymnases");
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});
afterEach(cleanup);

describe("Gymnases : fermetures", () => {
  it("montre ce qu'il faut déplacer, dans l'ordre des heures, à l'heure du club", () => {
    show([closure({ conflicts: CONFLICTS, reason: "Travaux" }), closure({ id: "c2", venueName: "Clavel", clubVenueId: "v1" })]);
    expect(screen.getAllByText(/à déplacer$/i, { selector: "span span" }).map((e) => e.textContent)).toEqual(["2 à déplacer", "Rien à déplacer"]);
    expect(screen.getByText("Travaux")).toBeTruthy();
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Entraînement U9samedi 9 janvier, 10:00", "/c/club-a/entrainements"],
      ["U15 (F) contre Agdesamedi 9 janvier, 15:00", "/c/club-a/matchs/m1"],
    ]);
  });

  it("filtre par gymnase, gardé dans l'adresse ; une fermeture ajoutée ailleurs reste visible", async () => {
    createVenueClosure.mockResolvedValue(closure({ conflicts: CONFLICTS }));
    show([closure({ id: "c2", venueName: "Clavel", clubVenueId: "v1" }), closure()]);
    click("Filtrer : Tous les gymnases");
    fireEvent.click(screen.getByRole("radio", { name: /^Clavel/ }), { detail: 1 });
    expect(window.location.search).toBe("?gymnase=v1");
    expect(screen.queryByRole("listitem", { name: "Le Lido" })).toBeNull();
    click("Nouvelle fermeture");
    expect(screen.getByLabelText<HTMLSelectElement>(/^Gymnase/).value).toBe("v1");
    fireEvent.change(screen.getByLabelText(/^Gymnase/), { target: { value: "v2" } });
    fireEvent.change(screen.getByLabelText(/^Du/), { target: { value: "2027-01-09" } });
    click("Ajouter");
    expect(await screen.findByText("Fermeture ajoutée, 2 à déplacer")).toBeTruthy();
    expect(window.location.search).toBe("");
  });

  it("contrôle la saisie avant d'envoyer", async () => {
    createVenueClosure.mockResolvedValue(closure());
    show();
    click("Nouvelle fermeture");
    click("Ajouter");
    expect(await screen.findByText("Choisissez le gymnase et la date.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Du/), { target: { value: "2027-01-09" } });
    fireEvent.change(screen.getByLabelText(/^Au/), { target: { value: "2027-01-08" } });
    click("Ajouter");
    expect(await screen.findByText(/La fin doit être après le début/)).toBeTruthy();
    expect(createVenueClosure).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Au/), { target: { value: "" } });
    click("Ajouter");
    expect(await screen.findByText("Fermeture ajoutée, rien à déplacer")).toBeTruthy();
    expect(createVenueClosure).toHaveBeenCalledWith("club-1", { clubVenueId: "v2", startDate: "2027-01-09", endDate: "2027-01-09", period: "day" });
  });

  it("supprime après une question qui nomme le gymnase et les dates", async () => {
    deleteVenueClosure.mockResolvedValue(undefined);
    show([closure()]);
    click(/^Supprimer la fermeture, Le Lido/);
    const question = within(await screen.findByRole("alertdialog"));
    expect(question.getByText(/^Le Lido, samedi 9 janvier/)).toBeTruthy();
    fireEvent.click(question.getByRole("button", { name: "Supprimer la fermeture" }));
    expect(await screen.findByText("Aucune fermeture à venir")).toBeTruthy();
    // Sans relecture, « Retour » ramènerait la fermeture supprimée.
    expect(refresh).toHaveBeenCalled();
  });

  it("déjà supprimée ailleurs : elle quitte la liste, sans erreur", async () => {
    deleteVenueClosure.mockRejectedValue(new ApiError(404, "NOT_FOUND", "Introuvable."));
    show([closure()]);
    click(/^Supprimer la fermeture, Le Lido/);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer la fermeture" }));
    expect(await screen.findByText("Aucune fermeture à venir")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sans gymnase, rien à ajouter ; lecture en panne, dite dans sa vue, même après un ajout", async () => {
    show([], []);
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();
    createVenueClosure.mockResolvedValue(closure());
    show(null);
    click("Nouvelle fermeture");
    fireEvent.change(screen.getByLabelText(/^Du/), { target: { value: "2027-01-09" } });
    click("Ajouter");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    // Une seule fermeture passerait pour la liste complète.
    expect(screen.getByText("Fermetures indisponibles")).toBeTruthy();
  });
});

describe("Gymnases : proposés aux dérogations", () => {
  it("allumer un gymnase, et le retrouver allumé en revenant", async () => {
    updateVenue.mockResolvedValue({ ...VENUES[0], active: true });
    show();
    const view = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
    view("Gymnases");
    fireEvent.click(screen.getByRole("switch", { name: /Clavel/ }));
    expect(await screen.findByText("Clavel : proposé pour les dérogations")).toBeTruthy();
    view("Fermetures");
    view("Gymnases");
    expect(screen.getByRole("switch", { name: /Clavel/ }).getAttribute("aria-checked")).toBe("true");
  });
});
