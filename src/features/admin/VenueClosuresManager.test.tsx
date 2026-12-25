// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClubVenueAdminDto, VenueClosureDto } from "@/lib/api/members";

const { createVenueClosure, deleteVenueClosure } = vi.hoisted(() => ({ createVenueClosure: vi.fn(), deleteVenueClosure: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { members: { createVenueClosure, deleteVenueClosure } } }));

import { VenueClosuresManager } from "./VenueClosuresManager";

const VENUES: ClubVenueAdminDto[] = [
  { id: "v1", name: "Clavel", address: null, active: false, sortOrder: 0 },
  { id: "v2", name: "Le Lido", address: null, active: true, sortOrder: 1 },
];
const closure = (over: Partial<VenueClosureDto> = {}): VenueClosureDto => ({ id: "c1", clubVenueId: "v2", venueName: "Le Lido", startDate: "2027-01-09", endDate: "2027-01-09", period: "day", reason: null, conflicts: [], ...over }) as VenueClosureDto;
const CONFLICTS = [
  { kind: "MATCH", id: "m1", startsAt: "2027-01-09T14:00:00Z", teamName: "U15 (F)", opponentName: "Agde" },
  { kind: "TRAINING", id: "t1", startsAt: "2027-01-09T09:00:00Z", teamName: "U9", opponentName: null },
] as VenueClosureDto["conflicts"];
const show = (closures: VenueClosureDto[] = [], venues = VENUES) => render(<VenueClosuresManager clubId="club-1" clubSlug="club-a" timeZone="Europe/Paris" venues={venues} initialClosures={closures} />);

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("VenueClosuresManager", () => {
  it("montre ce qu'il faut déplacer, dans l'ordre des heures ; rien si aucun conflit", () => {
    show([closure({ conflicts: CONFLICTS }), closure({ id: "c2", venueName: "Clavel" })]);
    expect(screen.getAllByText(/à déplacer/).map((e) => e.textContent)).toEqual(["2 à déplacer"]);
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Entraînement U9", "/c/club-a/entrainements"],
      ["Match U15 (F) contre Agde", "/c/club-a/matchs/m1"],
    ]);
  });

  it("ajoute depuis le panneau : contrôle la saisie, puis annonce le résultat", async () => {
    createVenueClosure.mockResolvedValue(closure({ conflicts: CONFLICTS }));
    show();
    expect(screen.queryByLabelText(/^Gymnase/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une indisponibilité" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(await screen.findByText("Choisissez le gymnase et la date.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Du/), { target: { value: "2027-01-09" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(await screen.findByText("Indisponibilité ajoutée : 2 à déplacer.")).toBeTruthy();
    expect(createVenueClosure).toHaveBeenCalledWith("club-1", { clubVenueId: "v2", startDate: "2027-01-09", endDate: "2027-01-09", period: "day" });
    expect(screen.queryByLabelText(/^Gymnase/)).toBeNull();
  });

  it("supprime après confirmation", async () => {
    deleteVenueClosure.mockResolvedValue(undefined);
    show([closure()]);
    fireEvent.click(screen.getByRole("button", { name: /Supprimer l'indisponibilité/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    expect(await screen.findByText("Aucune indisponibilité à venir")).toBeTruthy();
  });

  it("sans gymnase : rien à ajouter", () => {
    show([], []);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("dit quand il n'y a aucun conflit, et où retrouver les matchs concernés", () => {
    show([closure({ conflicts: CONFLICTS }), closure({ id: "c2" })]);
    expect(screen.getAllByText("Aucun conflit")).toHaveLength(1);
    expect(screen.getByText(/dans Anomalies pour les matchs/)).toBeTruthy();
  });
});
