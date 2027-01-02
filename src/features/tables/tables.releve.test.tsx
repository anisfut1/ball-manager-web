// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoardView } from "@/features/public-tables/BoardView";
import type { ClubRole } from "@/lib/permissions/roles";
import { NOW, slot, tableMatch, WEEKEND } from "./tables.fixtures";

/** Relevé des Tables de marque (design-plans/29-tables.md) : un test par ligne, passé d'abord sur les écrans d'avant. */
const api = vi.hoisted(() => ({ list: vi.fn(), publicList: vi.fn(), suggestions: vi.fn(), assign: vi.fn(), unassign: vi.fn(), setRefereeStatus: vi.fn(), put: vi.fn(), del: vi.fn(), refresh: vi.fn(), board: vi.fn(), memberBoard: vi.fn(), roles: { value: ["club_admin"] as ClubRole[] } }));
vi.mock("next/navigation", async () => ({ ...(await import("@/lib/ui/navigation.fixture")).navigationMock("/tables", { refresh: api.refresh }), unstable_rethrow: () => undefined }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireAnyClubRoleContext: async () => ({ id: "c", timezone: "Europe/Paris", roles: api.roles.value }) }));
vi.mock("@/lib/api/server", () => ({ api: { tables: { list: api.list } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { tables: { suggestions: api.suggestions, assign: api.assign, unassign: api.unassign, setRefereeStatus: api.setRefereeStatus } } }));
vi.mock("@/lib/api/publicTables", () => ({ listPublicTableAssignments: api.publicList, putPublicTableAssignment: api.put, deletePublicTableAssignment: api.del, getPublicTableSuggestions: api.suggestions, setPublicRefereeStatus: api.setRefereeStatus, getMemberTableLeaderboard: api.memberBoard }));
vi.mock("@/features/tables/club-leaderboard", () => ({ loadClubLeaderboard: api.board }));
const { default: TablesPage } = await import("@/app/c/[clubSlug]/tables/page");

const ranked = (rank: number, id: string, firstName: string, done: number) => ({ rank, licencie: { id, firstName, lastName: "Exemple", photoUrl: null }, done, upcoming: 0, byRole: [] });
const BOARD = { seasonStart: "2026-08-01", totalDone: 26, entries: [ranked(1, "camille", "Camille", 9), ranked(2, "noa", "Noa", 7), ranked(3, "lou", "Louison", 6), ranked(4, "alix", "Alix", 4)] };
/** Le panneau « Tenir la marque ? », ouvert. */
const offer = (name: string) => screen.findByRole("dialog", { name });
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const button = (name: string | RegExp, index = 0) => screen.getAllByRole("button", { name })[index]!;
/** Un match complet tient sur une ligne : on les ouvre tous. */
function openMatches() {
  for (const toggle of screen.queryAllByRole("button", { expanded: false }).filter((b) => /contre/.test(b.textContent ?? ""))) fireEvent.click(toggle);
}
const address = (searchParams: Record<string, string>) => window.history.replaceState(null, "", `/tables?${new URLSearchParams(searchParams)}`);
async function showClub(roles: ClubRole[] = ["club_admin"], searchParams: Record<string, string> = {}) {
  address(searchParams);
  api.roles.value = roles;
  render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve(searchParams) }));
  openMatches();
}
async function showPublic(canManage: boolean, id = "alix", over: Partial<Parameters<typeof BoardView>[0]> = {}) {
  render(<BoardView {...over} clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id, firstName: "Alix", lastName: "Exemple" }} canManage={canManage} onTokenRefused={vi.fn()} onSignOut={api.refresh} />);
  await waitFor(() => expect(text()).toContain("Mauguio"));
  openMatches();
}

beforeEach(() => {
  address({});
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = ((query: string) => ({ matches: true, media: query })) as never;
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  for (const mock of [api.list, api.publicList, api.suggestions, api.assign, api.unassign, api.setRefereeStatus, api.put, api.del, api.refresh]) mock.mockReset().mockResolvedValue({});
  api.board.mockReset().mockResolvedValue(BOARD);
  api.memberBoard.mockReset().mockResolvedValue(BOARD);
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
    for (const part of ["Marqueur", "Chronométreur", "Délégué de club", "Arbitre", "Alix Exemple", "Conflit, Camille : Match extérieur avec U18 (M) à 14:30"]) expect(document.body.innerHTML).toContain(part);
    expect(button(/Arbitre : arbitre officiel FFBB déjà désigné/)).toBeTruthy();
    // L'équipe de la personne : sous son poste, et dans le panneau.
    expect(button(/^Modifier le marqueur/).textContent).toBe("AEAlixMarqueurU18 (M)");
    api.suggestions.mockResolvedValue({ recommended: [], available: [], unavailable: [] });
    fireEvent.click(button(/^Modifier le marqueur/));
    expect((await screen.findByRole("dialog", { name: "Qui tient la marque ?" })).textContent).toContain("Tient ce posteAlix ExempleU18 (M)");
  });

  it("à attribuer et conflits comptés", async () => {
    await showClub();
    expect(text()).toMatch(/2 postes à pourvoir/);
    expect(text()).toMatch(/1 ?conflit/);
  });

  it("choisir : suggestions du poste, désignation, message, relecture", async () => {
    api.suggestions.mockResolvedValue({ recommended: [{ licencie: { id: "zoe", firstName: "Zoé", lastName: "Essai", photoUrl: null }, teams: [], eligibility: "RECOMMENDED", reasons: [], isCurrentHolder: false }], available: [], unavailable: [] });
    api.assign.mockResolvedValue({ assignment: { licencie: { firstName: "Zoé", lastName: "Essai" } } });
    await showClub();
    fireEvent.click(button(/^Choisir un délégué de club/));
    const sheet = await screen.findByRole("dialog", { name: "Qui est délégué de club ?" });
    expect(sheet.textContent).toContain("U13 (F) contre Agde, samedi 12 décembre, 14:00");
    expect(within(sheet).getByRole<HTMLButtonElement>("button", { name: "Choisir une personne" }).disabled).toBe(true);
    fireEvent.click(await within(sheet).findByRole("radio", { name: /^Zoé Essai/ }));
    expect(api.assign).not.toHaveBeenCalled();
    fireEvent.click(within(sheet).getByRole("button", { name: "Choisir Zoé" }));
    await waitFor(() => expect(api.assign).toHaveBeenCalledWith("c", "m1", "CLUB_DELEGATE", { licencieId: "zoe" }));
    await waitFor(() => expect(text()).toContain("Zoé Essai affecté·e comme délégué de club"));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("modifier ou remplacer ouvre le panneau, où l'on retire aussi, avec confirmation ; pas besoin d'arbitre", async () => {
    api.suggestions.mockResolvedValue({ recommended: [], available: [], unavailable: [] });
    await showClub();
    expect(button(/^Remplacer le chronométreur/)).toBeTruthy();
    fireEvent.click(button(/^Modifier le marqueur/));
    fireEvent.click(await screen.findByRole("button", { name: "Retirer Alix" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer Alix" }));
    await waitFor(() => expect(api.unassign).toHaveBeenCalledWith("c", "m1", "SCORER"));
    fireEvent.click(button(/^Choisir un arbitre/));
    fireEvent.click(await screen.findByRole("switch", { name: /Pas besoin d'arbitre/ }));
    await waitFor(() => expect(api.setRefereeStatus).toHaveBeenCalledWith("c", "m1", true));
  });

  it("quelqu'un qui joue au même moment : une question avant ; déjà pris ailleurs : pas de choix", async () => {
    const candidate = (id: string, firstName: string, reasonCode: string, reason: string) => ({ licencie: { id, firstName, lastName: "Essai", photoUrl: null }, teams: [{ id: "u15", name: "U15 (M)" }], reasonCode, reason });
    api.suggestions.mockResolvedValue({ recommended: [], available: [], unavailable: [candidate("leo", "Léo", "MATCH_CONFLICT", "Joue à 14:00 avec U15 (M)"), candidate("eva", "Éva", "TABLE_ASSIGNMENT_CONFLICT", "Déjà à une autre table")] });
    api.assign.mockResolvedValue({ assignment: { licencie: { firstName: "Léo", lastName: "Essai" } } });
    await showClub();
    fireEvent.click(button(/^Choisir un délégué de club/));
    expect(await screen.findByText("Déjà à une autre table")).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /Essai/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("radio", { name: /^Léo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Choisir Léo" }));
    const question = await screen.findByRole("alertdialog", { name: "Choisir Léo quand même ?" });
    expect(api.assign).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole("button", { name: "Choisir Léo quand même" }));
    await waitFor(() => expect(api.assign).toHaveBeenCalledWith("c", "m1", "CLUB_DELEGATE", { licencieId: "leo", ignoreMatchConflict: true }));
  });

  it("arbitre pas nécessaire : dit sur le poste, et l'interrupteur le remet", async () => {
    await showClub();
    fireEvent.click(button(/Arbitre : arbitre officiel FFBB déjà désigné/));
    const toggle = within(await screen.findByRole("dialog", { name: "Qui arbitre ?" })).getByRole("switch", { name: /Pas besoin d'arbitre/ });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    await waitFor(() => expect(api.setRefereeStatus).toHaveBeenCalledWith("c", "m2", false));
  });

  it("podium en tête : les trois premiers et les totaux du club ; en panne, la page s'affiche", async () => {
    await showClub();
    const podium = screen.getByRole("region", { name: "Le podium de la saison" });
    expect(within(podium).getAllByRole("listitem")).toHaveLength(3);
    for (const part of ["Camille", "9", "26 tables tenues cette saison", "Par 4 personnes du club"]) expect(podium.textContent).toContain(part);
    cleanup();
    api.board.mockRejectedValue(new Error("panne"));
    await showClub();
    expect(text()).toContain("Podium indisponible pour l'instant");
    expect(text()).toContain("Mauguio");
  });

  it("classement ; accès publics pour un admin seulement ; aucun match", async () => {
    await showClub();
    expect(screen.getByRole("link", { name: /Classement/ }).getAttribute("href")).toBe("/c/demo/tables/classement");
    expect(screen.getByRole("link", { name: /^Accès/ }).getAttribute("href")).toBe("/c/demo/joueurs/acces");
    cleanup();
    api.list.mockResolvedValue([]);
    await showClub(["responsable_tables"]);
    expect(screen.queryByRole("link", { name: /^Accès/ })).toBeNull();
    expect(text()).toMatch(/Aucun match à domicile/);
  });

  it("lien vers un week-end : cette semaine-là est demandée", async () => {
    await showClub(["club_admin"], { weekend: "2026-11-07" });
    const { from, to } = api.list.mock.calls[0]![1] as { from: string; to: string };
    expect(from <= "2026-11-06T23:00:00.000Z" && to >= "2026-11-08T23:00:00.000Z").toBe(true);
  });
});

describe("Tables, espace public : rien ne disparaît", () => {
  it("joueur : « + » demande confirmation, son poste se libère, celui des autres se lit seulement", async () => {
    await showPublic(false);
    expect(button(/^Me retirer, poste de marqueur/).textContent).toContain("Toi");
    expect(screen.queryByRole("button", { name: /Modifier|^Retirer|^Choisir/ })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    // Déjà marqueur sur ce match : l'API refuse un second poste, on ne le propose pas.
    expect(screen.queryByRole("button", { name: /^Tenir ce poste/ })).toBeNull();
    expect(text()).toContain("Tu tiens déjà un poste sur ce match. Pour en changer, retire-toi d'abord.");
    fireEvent.click(button(/^Me retirer, poste de marqueur/));
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Te retirer de cette table ?" })).getByRole("button", { name: "Me retirer" }));
    await waitFor(() => expect(api.del).toHaveBeenCalledWith("demo", "as:alix", "m1", "SCORER"));
    cleanup();
    await showPublic(false, "noa");
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    const sheet = await offer("Être délégué de club ?");
    for (const part of ["U13 (F) contre Agde", "Samedi 12 décembre, 14:00, Gymnase Démo", "Pour Alix", "La même semaine, Alix tient déjà", "Marqueur, samedi 12 décembre à 16:00"]) expect(sheet.textContent).toContain(part);
    expect(api.put).not.toHaveBeenCalled();
    fireEvent.click(within(sheet).getByRole("button", { name: "Je m'en occupe" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("demo", "as:alix", "m1", "CLUB_DELEGATE", undefined, false));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(text()).toContain("C'est noté : délégué de club");
  });

  it("« Plus tard » : rien ne part", async () => {
    await showPublic(false, "sacha");
    fireEvent.click(button(/^Tenir ce poste, arbitre/));
    fireEvent.click(within(await offer("Arbitrer ce match ?")).getByRole("button", { name: "Plus tard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("plusieurs personnes dans le compte : on choisit qui, avec son propre jeton ; déjà sur ce match, c'est dit", async () => {
    await showPublic(false, "alix", { family: [{ id: "camille", firstName: "Camille", token: "as:camille" }, { id: "adam", firstName: "Adam", token: "as:adam" }] });
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    const sheet = await offer("Être délégué de club ?");
    expect(within(sheet).getByRole("radio", { name: "Adam" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Camille" }));
    expect(sheet.textContent).toContain("Camille tient déjà un poste sur ce match : chronométreur.");
    expect(within(sheet).getByRole<HTMLButtonElement>("button", { name: "Je m'en occupe" }).disabled).toBe(true);
    fireEvent.click(within(sheet).getByRole("radio", { name: "Adam" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Je m'en occupe" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("demo", "as:adam", "m1", "CLUB_DELEGATE", undefined, false));
    expect(await screen.findByText("C'est noté pour Adam : délégué de club")).toBeTruthy();
    fireEvent.click(button(/^Retirer Camille, poste de chronométreur/));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer Camille" }));
    await waitFor(() => expect(api.del).toHaveBeenCalledWith("demo", "as:camille", "m1", "TIMEKEEPER"));
  });

  it("son équipe joue sur ce créneau : averti, « Me positionner quand même » ; autre refus : dit, et la page est relue", async () => {
    const { ApiError } = await import("@/lib/api/client");
    api.put.mockRejectedValueOnce(new ApiError(409, "MATCH_CONFLICT", "Match à domicile avec U18 (M) à 14:00"));
    await showPublic(false, "sacha");
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    fireEvent.click(await screen.findByRole("button", { name: "Je m'en occupe" }));
    expect(await screen.findByText(/Match à domicile avec U18 \(M\) à 14:00\. Si tu ne joues pas ce match, tu peux quand même faire la table/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Me positionner quand même" }));
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith("demo", "as:alix", "m1", "CLUB_DELEGATE", undefined, true));
    cleanup();
    api.put.mockRejectedValueOnce(new ApiError(409, "TABLE_ASSIGNMENT_CONFLICT", "Ce poste est déjà pris."));
    await showPublic(false, "sacha");
    const reads = api.publicList.mock.calls.length;
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    fireEvent.click(await screen.findByRole("button", { name: "Je m'en occupe" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Ce poste est déjà pris.");
    expect(screen.queryByRole("button", { name: "Me positionner quand même" })).toBeNull();
    await waitFor(() => expect(api.publicList.mock.calls.length).toBe(reads + 1));
  });

  it("pendant l'envoi, la personne ne change pas ; « quand même » vise celle qui a été refusée", async () => {
    const { ApiError } = await import("@/lib/api/client");
    let refuse: (error: unknown) => void = () => undefined;
    api.put.mockReturnValueOnce(new Promise((_resolve, reject) => (refuse = reject)));
    await showPublic(false, "sacha", { family: [{ id: "adam", firstName: "Adam", token: "as:adam" }] });
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    const sheet = await offer("Être délégué de club ?");
    const choose = (name: string) => fireEvent.click(within(sheet).getByRole("radio", { name }));
    choose("Adam");
    fireEvent.click(within(sheet).getByRole("button", { name: "Je m'en occupe" }));
    expect(within(sheet).getByRole<HTMLButtonElement>("radio", { name: "Alix" }).disabled).toBe(true);
    choose("Alix");
    await act(async () => refuse(new ApiError(409, "MATCH_CONFLICT", "Match à domicile avec U18 (M) à 14:00")));
    expect(sheet.textContent).toContain("Possible seulement si Adam ne joue pas ce match.");
    // Changer de personne après le refus : on repart d'une demande simple.
    choose("Alix");
    expect(within(sheet).queryByRole("button", { name: /quand même/ })).toBeNull();
    choose("Adam");
    api.put.mockRejectedValueOnce(new ApiError(409, "MATCH_CONFLICT", "Match à domicile avec U18 (M) à 14:00"));
    fireEvent.click(within(sheet).getByRole("button", { name: "Je m'en occupe" }));
    fireEvent.click(await within(sheet).findByRole("button", { name: "Choisir Adam quand même" }));
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith("demo", "as:adam", "m1", "CLUB_DELEGATE", undefined, true));
  });

  it("podium : sa place et l'écart ; sur le podium ; aucune table tenue ; moins de trois personnes", async () => {
    await showPublic(false);
    const podium = () => screen.getByRole("region", { name: "Le podium de la saison" });
    await waitFor(() => expect(podium().textContent).toContain("4 tables, 4e du clubÀ 2 tables du podium"));
    expect(api.memberBoard).toHaveBeenCalledWith("demo", "as:alix");
    expect(within(podium()).getByRole("link", { name: "Classement" }).getAttribute("href")).toBe("/public/demo/tables/classement");
    cleanup();
    await showPublic(false, "noa");
    await waitFor(() => expect(podium().textContent).toContain("7 tables, 2e du clubSur le podium"));
    cleanup();
    api.memberBoard.mockResolvedValue({ ...BOARD, entries: [], totalDone: 0 });
    await showPublic(false);
    await waitFor(() => expect(podium().textContent).toContain("Aucune table tenue cette saison"));
    expect(within(podium()).queryAllByRole("listitem")).toHaveLength(0);
    cleanup();
    // Deux ex æquo en tête, et c'est tout : deux marches, aucun écart inventé.
    api.memberBoard.mockResolvedValue({ ...BOARD, entries: [ranked(1, "camille", "Camille", 2), ranked(1, "noa", "Noa", 2)] });
    await showPublic(false);
    await waitFor(() => expect(within(podium()).getAllByRole("listitem")).toHaveLength(2));
    expect(podium().textContent).toContain("Aucune table tenue cette saison");
    expect(podium().textContent).not.toContain("du podium");
  });

  it("coach : désigne, modifie, retire ; « Ce n'est pas moi » ; totaux et « Accès » pour l'administrateur", async () => {
    await showPublic(true, "alix", { totals: true, accessHref: "/c/demo/joueurs/acces" });
    for (const name of [/^Choisir un délégué de club/, /^Modifier le marqueur/, /^Remplacer le chronométreur/]) expect(button(name)).toBeTruthy();
    expect(await screen.findByText("26 tables tenues cette saison")).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Accès/ }).getAttribute("href")).toBe("/c/demo/joueurs/acces");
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
  const toggle = (name: RegExp) => screen.getByRole("button", { name, expanded: false });
  const cards = () => [...document.querySelectorAll("li[id^=table-]")].map((li) => li.id);
  const mountClub = async (searchParams: Record<string, string> = {}) => {
    address(searchParams);
    api.list.mockResolvedValue([WEEKDAY, ...WEEKEND, OFF, LATER]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve(searchParams) }));
  };

  it("six semaines entières à partir du lundi, matchs annulés compris", async () => {
    await mountClub();
    expect(api.list).toHaveBeenCalledWith("c", { from: "2026-12-06T23:00:00.000Z", to: "2027-01-17T23:00:00.000Z", calledOff: true });
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent).slice(1)).toEqual(["Mercredi 9 décembre", "Samedi 12 décembre"]);
  });

  it("une semaine à la fois ; les autres dans le sélecteur, avec ce qui manque", async () => {
    await mountClub();
    expect(cards()).toHaveLength(4);
    const nav = within(screen.getByRole("navigation", { name: "Choisir la semaine" }));
    expect(nav.getByText(/6 postes à pourvoir, 1 conflit/)).toBeTruthy();
    fireEvent.click(nav.getByRole("button", { name: /12 et 13 décembre/ }));
    expect(screen.getAllByRole("option").map((o) => [o.textContent, o.getAttribute("href")])).toEqual([
      ["Week-end du 12 au 13 décembreCette semaine6 à pourvoir", "/tables?weekend=2026-12-12"],
      ["Week-end du 9 au 10 janvier4 à pourvoir", "/tables?weekend=2027-01-09"],
    ]);
  });

  it("flèches : la semaine suivante qui a un match, la précédente ; puis revenir", async () => {
    await mountClub();
    const link = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect([link("Semaine suivante"), link("Semaine précédente")]).toEqual(["/tables?weekend=2027-01-09", "/tables?weekend=2026-12-05"]);
    cleanup();
    await mountClub({ weekend: "2027-01-08", vue: "a-pourvoir" });
    // Toujours lue depuis la semaine en cours : elle reste dans le sélecteur.
    expect(api.list).toHaveBeenLastCalledWith("c", expect.objectContaining({ from: "2026-12-06T23:00:00.000Z" }));
    expect(cards()).toEqual(["table-plus-tard"]);
    expect(link("Cette semaine")).toBe("/tables?weekend=2026-12-12&vue=a-pourvoir");
  });

  it("semaine sans match : le dit ; une date quelconque ouvre sa semaine", async () => {
    await mountClub({ weekend: "2026-11-04", semaines: "999" });
    expect(api.list).toHaveBeenLastCalledWith("c", expect.objectContaining({ from: "2026-11-01T23:00:00.000Z", to: "2026-12-13T23:00:00.000Z" }));
    expect(screen.getByText("Aucun match à domicile cette semaine-là")).toBeTruthy();
  });

  it("semaine en cours vide : la flèche précédente y mène vraiment", async () => {
    api.list.mockResolvedValue([LATER]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: "Semaine précédente" }).getAttribute("href")).toBe("/tables?weekend=2027-01-02");
    cleanup();
    await mountClub({ weekend: "2027-01-09" });
    expect(screen.getByRole("link", { name: "Semaine précédente" }).getAttribute("href")).toBe("/tables?weekend=2026-12-12");
  });

  it("équipe qui ne joue pas cette semaine : le dit, elle reste choisie", async () => {
    await mountClub({ equipe: "U11 (M)", vue: "a-pourvoir" });
    expect(screen.getByText("Aucun match de cette équipe cette semaine-là")).toBeTruthy();
    cleanup();
    await mountClub({ equipe: "Loisir" });
    expect(screen.getByRole("button", { name: "Filtrer : Loisir" })).toBeTruthy();
  });

  it("le poste a changé ailleurs : on le dit, et on ne retire pas quelqu'un d'autre ; refus : liste et page relues", async () => {
    const { ApiError } = await import("@/lib/api/client");
    const candidate = (id: string, firstName: string, isCurrentHolder: boolean) => ({ licencie: { id, firstName, lastName: "Essai", photoUrl: null }, teams: [], eligibility: "RECOMMENDED", reasons: [], isCurrentHolder });
    api.suggestions.mockResolvedValue({ recommended: [candidate("zoe", "Zoé", true), candidate("leo", "Léo", false)], available: [], unavailable: [] });
    api.assign.mockRejectedValue(new ApiError(409, "TABLE_ASSIGNMENT_CONFLICT", "Léo est déjà à une autre table."));
    await showClub();
    fireEvent.click(button(/^Modifier le marqueur/));
    expect(await screen.findByText("Zoé Essai tient maintenant ce poste.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retirer Alix" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /^Léo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Choisir Léo" }));
    expect(await screen.findByText("Léo est déjà à une autre table. La liste est à jour.")).toBeTruthy();
    expect(api.refresh).toHaveBeenCalled();
  });

  it("licencié : pendant la lecture d'une autre période, jamais « Aucun match » ; une réponse en retard ne compte pas", async () => {
    const answers: ((value: unknown) => void)[] = [];
    api.publicList.mockReset().mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "x", firstName: "Alix", lastName: "E" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={vi.fn()} />);
    act(() => window.history.replaceState(null, "", "/tables?weekend=2026-11-07"));
    await waitFor(() => expect(answers).toHaveLength(2));
    expect(text()).not.toContain("Aucun match");
    await act(async () => answers[1]!({ me: {}, matches: [tableMatch("nov", "2026-11-07T13:00:00Z", { opponent: "Lattes" })] }));
    await act(async () => answers[0]!({ me: {}, matches: WEEKEND }));
    expect(text()).toContain("Lattes");
    expect(text()).not.toContain("Mauguio");
  });

  it("licencié : notification vers un match hors de ces semaines, on le dit", async () => {
    address({ match: "loin" });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "x", firstName: "Alix", lastName: "E" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={vi.fn()} focusMatchId="loin" />);
    expect(await screen.findByText(/Le match demandé n'est pas dans ces semaines : cherche sa date/)).toBeTruthy();
  });

  it("semaine en cours vide : on arrive sur la première qui a un match", async () => {
    api.list.mockResolvedValue([LATER]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve({}) }));
    expect(cards()).toEqual(["table-plus-tard"]);
  });

  it("une carte par match, ses quatre postes sans rien ouvrir ; complet, une ligne qui s'ouvre", async () => {
    await mountClub();
    const card = (id: string) => document.getElementById(`table-${id}`)!;
    expect(card("mer").textContent).toContain("SF (F) contre Jacou");
    expect(within(card("m1")).getAllByRole("button")).toHaveLength(4);
    const line = toggle(/^16:00/);
    expect(line.textContent).toContain("Complet");
    expect(card("m2").querySelectorAll("button")).toHaveLength(1);
    fireEvent.click(line);
    expect(within(card("m2")).getAllByRole("button")).toHaveLength(5);
  });

  it("complet, mais la personne y tient un poste ou il y a un conflit : les postes restent visibles", async () => {
    const full = { scorer: slot("alix", "Alix"), timekeeper: slot("noa", "Noa"), clubDelegate: slot("lou", "Louison"), referee: slot("mae", "Maé") };
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [tableMatch("moi", "2026-12-12T13:00:00Z", { opponent: "Mauguio", posts: full }), tableMatch("conflit", "2026-12-12T15:00:00Z", { posts: { ...full, scorer: slot("zoe", "Zoé", "Joue à 16:00") } })] });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={vi.fn()} />);
    await screen.findByText("Conflit, Zoé : Joue à 16:00");
    expect(screen.queryByRole("button", { expanded: false, name: /contre/ })).toBeNull();
    expect(button(/^Me retirer, poste de marqueur/)).toBeTruthy();
  });

  it("match reporté : marqué, rien à pourvoir, on peut seulement retirer la personne prévue", async () => {
    await mountClub();
    const item = document.getElementById("table-off")!;
    expect(item.textContent).toContain("Reporté");
    expect(item.textContent).toContain("Aucune table à tenir. Était prévu : Alix Exemple");
    expect(within(item).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Retirer le marqueur. Marqueur : Alix Exemple, U18 (M)"]);
  });

  it("forfait et annulé en rouge, reporté en ambre (REGLES_UI.md §9)", async () => {
    api.list.mockResolvedValue([tableMatch("f", "2026-12-12T18:00:00Z", { status: "forfeit" }), tableMatch("a", "2026-12-12T19:00:00Z", { status: "cancelled" }), tableMatch("r", "2026-12-12T20:00:00Z", { status: "postponed" })]);
    render(await TablesPage({ params: Promise.resolve({ clubSlug: "demo" }), searchParams: Promise.resolve({}) }));
    const tone = (label: string) => /text-(danger|warning)/.exec(screen.getByText(label).parentElement!.className)?.[1];
    expect([tone("Forfait"), tone("Annulé"), tone("Reporté")]).toEqual(["danger", "danger", "warning"]);
  });

  it("retrait refusé : dit sous les postes, la personne reste", async () => {
    api.suggestions.mockResolvedValue({ recommended: [], available: [], unavailable: [] });
    api.unassign.mockRejectedValueOnce(new Error("réseau"));
    await showClub();
    fireEvent.click(button(/^Modifier le marqueur/));
    fireEvent.click(await screen.findByRole("button", { name: "Retirer Alix" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Retirer Alix" }));
    expect(await screen.findByText("Retrait impossible pour l'instant.")).toBeTruthy();
    expect(button(/^Modifier le marqueur/)).toBeTruthy();
  });

  it("vues et équipes, gardées dans l'adresse", async () => {
    await mountClub();
    const rows = cards;
    fireEvent.click(screen.getByRole("radio", { name: "À pourvoir" }));
    expect([rows(), window.location.search]).toEqual([["table-mer", "table-m1"], "?vue=a-pourvoir"]);
    fireEvent.click(screen.getByRole("radio", { name: "Conflits" }));
    expect(rows()).toEqual(["table-m1"]);
    fireEvent.click(screen.getByRole("button", { name: /^Filtrer/ }));
    fireEvent.click(screen.getByRole("button", { name: /^U15 \(M\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "Voir 1 match" }));
    expect(screen.getByText("Aucun conflit")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Tous" }));
    expect(rows()).toEqual(["table-m2"]);
    expect(screen.getByRole("button", { name: "Filtrer : U15 (M)" })).toBeTruthy();
    // Le nom du filtre reste lisible sous la barre, avec une croix.
    expect(screen.getByRole("link", { name: "Enlever le filtre U15 (M)" }).getAttribute("href")).toBe("/tables");
  });

  it("joueur : « Ta prochaine table », les autres à déplier, sans les reportées ni les passées ; rien à faire sur un match reporté", async () => {
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [...WEEKEND, OFF, tableMatch("hier", "2026-12-08T18:00:00Z", { posts: { referee: slot("alix", "Alix") } }), tableMatch("apres", "2026-12-19T18:00:00Z", { opponent: "Union du Lac", posts: { referee: slot("alix", "Alix") } })] });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={api.refresh} />);
    const mine = await screen.findByRole("region", { name: "Ta prochaine table" });
    const duties = () => within(mine).getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(duties()).toEqual(["/public/demo/matchs/m1"]);
    for (const part of ["sam.", "12", "samedi 12 décembre", "Marqueur, 14:00", "U13 (F) contre AgdeGymnase Démo"]) expect(mine.textContent).toContain(part);
    fireEvent.click(within(mine).getByRole("button", { name: "et 1 autre" }));
    expect(duties()).toEqual(["/public/demo/matchs/m1", "/public/demo/matchs/apres"]);
    expect(screen.queryByRole("radio", { name: /^Conflits/ })).toBeNull();
    expect(screen.getByRole("radio", { name: /^Postes libres/ })).toBeTruthy();
    expect(text()).toMatch(/5 postes libres/);
    expect(within(document.getElementById("table-off")!).queryByRole("button")).toBeNull();
  });

  it("notification : le bon match est montré, ouvert même complet, une seule fois", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const full = tableMatch("plus-tard", "2027-01-09T14:00:00Z", { team: "U11 (M)", opponent: "Union du Lac", refereeNotNeeded: true, posts: { scorer: slot("noa", "Noa"), timekeeper: slot("lou", "Louison") } });
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [...WEEKEND, full] });
    render(<BoardView clubSlug="demo" clubTimezone="Europe/Paris" token="as:alix" me={{ id: "alix", firstName: "Alix", lastName: "Exemple" }} canManage={false} onTokenRefused={vi.fn()} onSignOut={api.refresh} focusMatchId="plus-tard" />);
    await screen.findByText(/^9 et 10 janvier/);
    api.publicList.mockResolvedValue({ me: { id: "alix" }, matches: [...WEEKEND, { ...full, assignments: { ...full.assignments, clubDelegate: slot("mae", "Maé") } }] });
    fireEvent.click(button(/^Tenir ce poste, délégué de club/));
    fireEvent.click(await screen.findByRole("button", { name: "Je m'en occupe" }));
    await waitFor(() => expect(api.publicList).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(within(document.getElementById("table-plus-tard")!).getByRole("button", { expanded: true })).toBeTruthy());
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});
