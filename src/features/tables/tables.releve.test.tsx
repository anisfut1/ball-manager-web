// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoardView } from "@/features/public-tables/BoardView";
import type { ClubRole } from "@/lib/permissions/roles";
import { NOW, WEEKEND } from "./tables.fixtures";

/** Relevé des Tables de marque (design-plans/29-tables.md) : un test par ligne, passé d'abord sur les écrans d'avant. */
const api = vi.hoisted(() => ({ list: vi.fn(), publicList: vi.fn(), suggestions: vi.fn(), assign: vi.fn(), unassign: vi.fn(), setRefereeStatus: vi.fn(), put: vi.fn(), del: vi.fn(), refresh: vi.fn(), roles: { value: ["club_admin"] as ClubRole[] } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh }) }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireAnyClubRoleContext: async () => ({ id: "c", timezone: "Europe/Paris", roles: api.roles.value }) }));
vi.mock("@/lib/api/server", () => ({ api: { tables: { list: api.list } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { tables: { suggestions: api.suggestions, assign: api.assign, unassign: api.unassign, setRefereeStatus: api.setRefereeStatus } } }));
vi.mock("@/lib/api/publicTables", () => ({ listPublicTableAssignments: api.publicList, putPublicTableAssignment: api.put, deletePublicTableAssignment: api.del, getPublicTableSuggestions: api.suggestions, setPublicRefereeStatus: api.setRefereeStatus }));
const { default: TablesPage } = await import("@/app/c/[clubSlug]/tables/page");

const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const button = (name: string | RegExp, index = 0) => screen.getAllByRole("button", { name })[index]!;
/** Une fois les matchs en lignes repliées, on les ouvre tous. */
function openMatches() {
  for (const toggle of screen.queryAllByRole("button", { expanded: false }).filter((b) => /contre/.test(b.textContent ?? ""))) fireEvent.click(toggle);
}
async function showClub(roles: ClubRole[] = ["club_admin"], searchParams: Record<string, string> = {}) {
  api.roles.value = roles;
  render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve(searchParams) }));
  openMatches();
}
async function showPublic(canManage: boolean) {
  render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={canManage} onLogout={api.refresh} />);
  await waitFor(() => expect(text()).toContain("Mauguio"));
  openMatches();
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  for (const mock of [api.list, api.publicList, api.suggestions, api.assign, api.unassign, api.setRefereeStatus, api.put, api.del, api.refresh]) mock.mockReset().mockResolvedValue({});
  api.list.mockResolvedValue(WEEKEND);
  api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: WEEKEND });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Tables, espace club : rien ne disparaît", () => {
  it("chaque match : équipe, adversaire, date, heure, gymnase", async () => {
    await showClub();
    for (const part of ["U13 (F)", "Agde", "14:00", "U15 (M)", "Mauguio", "16:00", "Gymnase Démo"]) expect(text()).toContain(part);
    expect(text()).toMatch(/12 déc/);
  });

  it("quatre postes, personne, équipe, motif du conflit, arbitre officiel", async () => {
    await showClub();
    for (const part of ["Marqueur", "Chronométreur", "Délégué de club", "Arbitre", "Alix Exemple", "U18 (M)", "Match extérieur avec U18 (M) à 14:30", "Arbitre officiel FFBB déjà désigné"]) expect(text()).toContain(part);
  });

  it("à attribuer et conflits comptés", async () => {
    await showClub();
    expect(text()).toMatch(/2 ?(à attribuer|à pourvoir)/);
    expect(text()).toMatch(/1 ?conflit/);
  });

  it("choisir : suggestions du poste, désignation, message, relecture", async () => {
    api.suggestions.mockResolvedValue({ recommended: [{ licencie: { id: "zoe", firstName: "Zoé", lastName: "Essai", photoUrl: null }, teams: [], eligibility: "RECOMMENDED", reasons: [], isCurrentHolder: false }], available: [], unavailable: [] });
    api.assign.mockResolvedValue({ assignment: { licencie: { firstName: "Zoé", lastName: "Essai" } } });
    await showClub();
    fireEvent.click(button("Choisir"));
    const sheet = await screen.findByRole("dialog", { name: "Choisir un délégué de club" });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Choisir" }));
    await waitFor(() => expect(api.assign).toHaveBeenCalledWith("c", "m1", "CLUB_DELEGATE", { licencieId: "zoe" }));
    await waitFor(() => expect(text()).toContain("Zoé Essai affecté·e comme délégué de club."));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("modifier, choisir un remplaçant ; retirer avec confirmation ; pas besoin d'arbitre", async () => {
    await showClub();
    expect(button("Modifier")).toBeTruthy();
    expect(button("Choisir un remplaçant")).toBeTruthy();
    fireEvent.click(button("Retirer"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer" }));
    await waitFor(() => expect(api.unassign).toHaveBeenCalledWith("c", "m1", "SCORER"));
    fireEvent.click(screen.getAllByRole("checkbox", { name: /Pas besoin d'arbitre/ })[0]!);
    await waitFor(() => expect(api.setRefereeStatus).toHaveBeenCalledWith("c", "m1", true));
  });

  it("classement ; accès publics pour un admin seulement ; aucun match", async () => {
    await showClub();
    expect(screen.getByRole("link", { name: /Classement/ }).getAttribute("href")).toBe("/c/demo/tables/classement");
    expect(screen.getByRole("link", { name: /[Aa]ccès publics/ }).getAttribute("href")).toBe("/c/demo/tables/public-access");
    cleanup();
    api.list.mockResolvedValue([]);
    await showClub(["responsable_tables"]);
    expect(screen.queryByRole("link", { name: /[Aa]ccès publics/ })).toBeNull();
    expect(text()).toMatch(/Aucun match à domicile/);
  });

  it("lien vers un week-end : cette semaine-là est demandée", async () => {
    await showClub(["club_admin"], { weekend: "2026-11-07" });
    const { from, to } = api.list.mock.calls[0]![1] as { from: string; to: string };
    expect(from <= "2026-11-06T23:00:00.000Z" && to >= "2026-11-08T23:00:00.000Z").toBe(true);
  });
});

describe("Tables, espace public : rien ne disparaît", () => {
  it("joueur : se positionne sur un poste libre, se retire du sien, ne touche pas aux autres", async () => {
    await showPublic(false);
    expect(text()).toContain("Alix Exemple (toi)");
    expect(screen.queryByRole("button", { name: /Modifier|^Retirer$|^Choisir/ })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(button("Se positionner"));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("demo", "as:alix", "m1", "CLUB_DELEGATE", undefined, false));
    fireEvent.click(button("Se retirer"));
    fireEvent.click(await screen.findByRole("button", { name: "Me retirer" }));
    await waitFor(() => expect(api.del).toHaveBeenCalledWith("demo", "as:alix", "m1", "SCORER"));
  });

  it("son équipe joue sur ce créneau : averti, il peut se positionner quand même", async () => {
    const { ApiError } = await import("@/lib/api/client");
    api.put.mockRejectedValueOnce(new ApiError(409, "MATCH_CONFLICT", "Match à domicile avec U18 (M) à 14:00"));
    await showPublic(false);
    fireEvent.click(button("Se positionner"));
    fireEvent.click(await screen.findByRole("button", { name: "Me positionner quand même" }));
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith("demo", "as:alix", "m1", "CLUB_DELEGATE", undefined, true));
  });

  it("coach : désigne, modifie, retire ; « Ce n'est pas moi »", async () => {
    await showPublic(true);
    for (const name of ["Choisir", "Modifier", "Retirer"]) expect(button(name)).toBeTruthy();
    expect(screen.getAllByRole("checkbox", { name: /Pas besoin d'arbitre/ })).toHaveLength(2);
    fireEvent.click(button("Ce n'est pas moi"));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("lien expiré : on ressort ; panne : on le dit", async () => {
    const { ApiError } = await import("@/lib/api/client");
    api.publicList.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Panne momentanée"));
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "E" }} canManage={false} onLogout={api.refresh} />);
    expect(await screen.findByText("Panne momentanée")).toBeTruthy();
    cleanup();
    api.publicList.mockRejectedValueOnce(new ApiError(401, "UNAUTHORIZED", "x"));
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "E" }} canManage={false} onLogout={api.refresh} />);
    await waitFor(() => expect(api.refresh).toHaveBeenCalled());
  });
});
