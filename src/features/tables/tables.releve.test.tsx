// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoardView } from "@/features/public-tables/BoardView";
import type { ClubRole } from "@/lib/permissions/roles";
import { NOW, slot, tableMatch, WEEKEND } from "./tables.fixtures";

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
  render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={canManage} onTokenRefused={vi.fn()} onSignOut={api.refresh} />);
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
    await waitFor(() => expect(text()).toContain("Zoé Essai affecté·e comme délégué de club"));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("modifier, choisir un remplaçant ; retirer avec confirmation ; pas besoin d'arbitre", async () => {
    await showClub();
    expect(button("Modifier")).toBeTruthy();
    expect(button("Choisir un remplaçant")).toBeTruthy();
    fireEvent.click(button("Retirer"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer Alix" }));
    await waitFor(() => expect(api.unassign).toHaveBeenCalledWith("c", "m1", "SCORER"));
    fireEvent.click(screen.getAllByRole("switch", { name: /Pas besoin d'arbitre/ })[0]!);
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
    expect(screen.queryByRole("switch")).toBeNull();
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
    expect(screen.getAllByRole("switch", { name: /Pas besoin d'arbitre/ })).toHaveLength(2);
    fireEvent.click(button("Ce n'est pas moi"));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("lien expiré : on ressort ; panne : on le dit", async () => {
    const { ApiError } = await import("@/lib/api/client");
    api.publicList.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Panne momentanée"));
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "E" }} canManage={false} onSignOut={vi.fn()} onTokenRefused={api.refresh} />);
    expect(await screen.findByText("Panne momentanée")).toBeTruthy();
    cleanup();
    api.publicList.mockRejectedValueOnce(new ApiError(401, "UNAUTHORIZED", "x"));
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "E" }} canManage={false} onTokenRefused={api.refresh} onSignOut={vi.fn()} />);
    await waitFor(() => expect(api.refresh).toHaveBeenCalled());
  });
});

describe("Tables : semaines, filtres, matchs annulés (plan 29)", () => {
  const WEEKDAY = tableMatch("mer", "2026-12-09T18:00:00Z", { team: "SF (F)", opponent: "JACOU" });
  const OFF = tableMatch("off", "2026-12-12T19:00:00Z", { team: "SM (M)", opponent: "Sète", status: "postponed", posts: { scorer: slot("alix", "Alix") } });
  const LATER = tableMatch("plus-tard", "2027-01-09T14:00:00Z", { team: "U11 (M)", opponent: "Lunel" });
  const week = (name: string) => screen.getByRole("region", { name });
  const toggle = (name: RegExp) => screen.getByRole("button", { name, expanded: false });
  const mountClub = async (searchParams: Record<string, string> = {}) => {
    api.list.mockResolvedValue([WEEKDAY, ...WEEKEND, OFF, LATER]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve(searchParams) }));
  };

  it("six semaines entières à partir du lundi, matchs annulés compris", async () => {
    await mountClub();
    expect(api.list).toHaveBeenCalledWith("c", { from: "2026-12-06T23:00:00.000Z", to: "2027-01-17T23:00:00.000Z", calledOff: true });
    expect(within(week("Cette semaine")).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Mercredi 9 décembre", "Samedi 12 décembre"]);
  });

  it("la semaine en cours est ouverte, les suivantes réduites avec leur compte", async () => {
    await mountClub();
    expect(within(week("Cette semaine")).getAllByRole("listitem")).toHaveLength(4);
    expect(week("Cette semaine").textContent).toContain("4 matchs · 5 postes remplis sur 11");
    const later = week("Week-end du 9 au 10 janvier");
    expect(later.textContent).toBe("Week-end du 9 au 10 janvier1 match · 0 poste rempli sur 44 à pourvoir");
    fireEvent.click(within(later).getByRole("button"));
    expect(within(later).getAllByRole("listitem")).toHaveLength(1);
  });

  it("une ligne dit ce qui manque, sans capitales ; aucun poste avant de l'ouvrir", async () => {
    await mountClub();
    expect(toggle(/^19:00/).textContent).toContain("SF (F) contre Jacou");
    expect(toggle(/^14:00/).textContent).toContain("Manque : délégué de club, arbitre");
    expect(screen.queryByRole("button", { name: "Choisir" })).toBeNull();
  });

  it("match reporté : marqué, rien à pourvoir, on peut seulement retirer la personne prévue", async () => {
    await mountClub();
    const row = toggle(/^20:00/);
    expect(row.textContent).toContain("Reporté");
    expect(row.textContent).toContain("Aucune table à tenir. Était prévu : Alix Exemple");
    fireEvent.click(row);
    const item = row.closest("li")!;
    expect(within(item).getAllByRole("button").map((b) => b.textContent)).toEqual([row.textContent, "Retirer"]);
    expect(within(item).queryByRole("switch")).toBeNull();
  });

  it("forfait et annulé en rouge, reporté en ambre (REGLES_UI.md §9)", async () => {
    api.list.mockResolvedValue([tableMatch("f", "2026-12-12T18:00:00Z", { status: "forfeit" }), tableMatch("a", "2026-12-12T19:00:00Z", { status: "cancelled" }), tableMatch("r", "2026-12-12T20:00:00Z", { status: "postponed" })]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve({}) }));
    const tone = (label: string) => /text-(danger|warning)/.exec(screen.getByText(label).parentElement!.className)?.[1];
    expect([tone("Forfait"), tone("Annulé"), tone("Reporté")]).toEqual(["danger", "danger", "warning"]);
  });

  it("retrait refusé : dit dans la tuile du poste, la personne reste", async () => {
    api.unassign.mockRejectedValueOnce(new Error("réseau"));
    await showClub();
    fireEvent.click(button("Retirer"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer Alix" }));
    expect(await screen.findByText("Retrait impossible. Réessaie.")).toBeTruthy();
    expect(text()).toContain("Alix Exemple");
  });

  it("filtres : seulement les matchs concernés, toutes les semaines ouvertes", async () => {
    await mountClub();
    fireEvent.click(screen.getByRole("button", { name: /^À pourvoir/ }));
    expect(screen.getByRole("button", { name: /^À pourvoir/ }).textContent).toBe("À pourvoir10");
    expect(screen.getAllByRole("listitem").map((li) => li.id)).toEqual(["table-mer", "table-m1", "table-plus-tard"]);
    fireEvent.click(screen.getByRole("button", { name: /^Conflits/ }));
    expect(screen.getAllByRole("listitem").map((li) => li.id)).toEqual(["table-m1"]);
  });

  it("semaines passées, voir plus loin, revenir ; une date quelconque ouvre sa semaine", async () => {
    await mountClub();
    const link = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect([link("Semaines passées"), link("Voir plus loin")]).toEqual(["/c/demo/tables?weekend=2026-10-31", "/c/demo/tables?semaines=12"]);
    cleanup();
    await mountClub({ weekend: "2026-11-04", semaines: "999" });
    expect(api.list).toHaveBeenLastCalledWith("c", expect.objectContaining({ from: "2026-11-01T23:00:00.000Z", to: "2026-12-13T23:00:00.000Z" }));
    expect(link("Revenir à cette semaine")).toBe("/c/demo/tables");
  });

  it("joueur : « Mes tables » à venir, sans les reportées ; ni conflits ; il se positionne nulle part sur un match reporté", async () => {
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [...WEEKEND, OFF, tableMatch("hier", "2026-12-08T18:00:00Z", { posts: { referee: slot("alix", "Alix") } })] });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={api.refresh} />);
    const mine = await screen.findByRole("region", { name: "Mes tables" });
    expect(within(mine).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Marqueur, U13 (F) contre Agdesamedi 12 décembre, 14:00, Gymnase Démo"]);
    expect(screen.queryByRole("button", { name: /^Conflits/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Postes libres/ })).toBeTruthy();
    fireEvent.click(toggle(/^20:00/));
    expect(within(document.getElementById("table-off")!).queryByRole("button", { name: "Se positionner" })).toBeNull();
  });

  it("notification : le match demandé est ouvert, une seule fois ; une désignation garde ce qui est ouvert", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [...WEEKEND, LATER] });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={api.refresh} focusMatchId="plus-tard" />);
    await screen.findByRole("region", { name: "Week-end du 9 au 10 janvier" });
    const item = document.getElementById("table-plus-tard")!;
    fireEvent.click(within(item).getAllByRole("button", { name: "Se positionner" })[0]!);
    await waitFor(() => expect(api.publicList).toHaveBeenCalledTimes(2));
    expect(within(document.getElementById("table-plus-tard")!).getAllByRole("button", { name: "Se positionner" })).toHaveLength(4);
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});
