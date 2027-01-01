// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicMatchHeader } from "@/components/public/PublicMatchHeader";
import type { PublicIdentityState } from "@/features/public/PublicIdentityProvider";
import type { MatchListItemDto } from "@/lib/api/matches";
import { hasAnyRole, VENUE_BOOKING_ROLES, type ClubRole } from "@/lib/permissions/roles";
import { VenueBookingAccess } from "./VenueBookingAccess";
import { VenueBookingView } from "./VenueBookingView";

let identity: PublicIdentityState;
vi.mock("@/features/public/PublicIdentityProvider", async (original) => ({ ...(await original<object>()), usePublicIdentity: () => ({ identity }) }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: ({ module }: { module: string }) => <p>Connexion {module}</p> }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/public/demo/matchs", { push: vi.fn(), refresh: vi.fn() }));
afterEach(cleanup);

const who = (over: { isClubAdmin?: boolean; canCreate?: boolean; canManage?: boolean; tables?: boolean }): PublicIdentityState => ({ token: "t", licencie: { id: "l", firstName: "Lina", lastName: "Exemple" }, isClubAdmin: over.isClubAdmin ?? false, derogationRequests: { canCreate: over.canCreate ?? false, canManage: over.canManage ?? false }, tables: { canManage: over.tables ?? false } });
const COORDINATOR = who({ canManage: true });
const ADMIN = who({ isClubAdmin: true });
const COACH = who({ canCreate: true, tables: true });
const PLAYER = who({});

describe("qui réserve les gymnases, espace des licenciés", () => {
  it.each([["coordinateur", COORDINATOR, true], ["administrateur", ADMIN, true], ["coach", COACH, false], ["joueur", PLAYER, false], ["visiteur", null, false], ["pas encore reconnu", undefined, false]])("%s", (_name, state, allowed) => {
    identity = state;
    const { container } = render(
      <>
        <PublicMatchHeader clubSlug="demo" active="matchs" description="d" />
        <VenueBookingAccess clubSlug="demo">
          <p>Planning</p>
        </VenueBookingAccess>
      </>,
    );
    expect(screen.queryByRole("link", { name: "Réservation de salle" })?.getAttribute("href") ?? null).toBe(allowed ? "/public/demo/matchs/reservation-salle" : null);
    expect(screen.queryByText("Planning") !== null).toBe(allowed);
    expect(container.textContent!.includes("Connexion booking")).toBe(state === null);
  });

  it("le bouton n'est que sur Matchs, pas sur Résultats", () => {
    identity = COORDINATOR;
    render(<PublicMatchHeader clubSlug="demo" active="resultats" description="d" />);
    expect(screen.queryByRole("link", { name: "Réservation de salle" })).toBeNull();
  });
});

it("espace du club : coordinateur et administrateur, jamais un coach", () => {
  const allowed = (role: ClubRole) => hasAnyRole([role], VENUE_BOOKING_ROLES);
  expect((["club_admin", "correspondant_club", "coach", "responsable_tables"] as const).filter(allowed)).toEqual(["club_admin", "correspondant_club"]);
});

it("la feuille : lit le mois demandé, liens et retour dans l'espace d'où l'on vient", async () => {
  const match = { id: "m1", teamName: "U13 (F)", opponentName: "CERCLE DU PONT", matchDatetime: "2027-01-09T14:00:00.000Z", isHome: true, status: "scheduled", venueName: "GYMNASE MUNICIPAL" } as unknown as MatchListItemDto;
  const matches = vi.fn().mockResolvedValue([match]);
  render(await VenueBookingView({ base: "/public/demo/matchs", query: { mois: "2027-01" }, club: { name: "Club Démo", logoUrl: null }, timeZone: "Europe/Paris", load: { teams: async () => [{ id: "t", name: "U13", sexe: "F", active: true }] as never, matches } }));
  expect(matches).toHaveBeenCalledWith(expect.objectContaining({ from: "2026-12-31T00:00:00.000Z" }));
  // Une seule colonne par équipe, même quand son nom ne dit pas « (F) ».
  expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Jour", "U13 (F)"]);
  expect(screen.getByRole("link", { name: /15h/ }).getAttribute("href")).toBe("/public/demo/matchs/m1");
  expect(screen.getByRole("link", { name: "Mois suivant" }).getAttribute("href")).toBe("/public/demo/matchs/reservation-salle?mois=2027-02");
  expect(screen.getByRole("link", { name: "Matchs" }).getAttribute("href")).toBe("/public/demo/matchs");
});
