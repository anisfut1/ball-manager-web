// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import { PublicHomeApp } from "./PublicHomeApp";
import * as f from "./home.fixtures";

const api = vi.hoisted(() => ({ home: vi.fn(), board: vi.fn(), center: vi.fn(), checklist: vi.fn(), setDone: vi.fn(), matches: vi.fn(), respond: vi.fn(), seen: vi.fn(), forget: vi.fn(), switchTo: vi.fn(), token: { value: "as:l1" } }));
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: api.home }));
vi.mock("@/lib/api/publicTables", () => ({ getTableLeaderboard: api.board }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicMatches: api.matches }));
vi.mock("@/lib/api/coachTasks", () => ({ getMyCoachChecklist: api.checklist, setCoachTaskDone: api.setDone }));
vi.mock("@/lib/api/teamLife", () => ({ publicTeamLife: { actionCenter: api.center, respond: api.respond, respondAvailability: api.respond, respondConvocation: api.respond, markLaundrySeen: api.seen } }));
vi.mock("@/features/licensed-access/LicensedSearchCard", () => ({ LicensedSearchCard: () => <p>Recherche d&apos;un licencié</p> }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: () => <p>Porte d&apos;accès</p> }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({
  usePublicIdentity: () => ({ identity: { token: api.token.value, licencie: { id: api.token.value === "as:l2" ? "l2" : "l1", firstName: "Lina", lastName: "Exemple" } }, forget: api.forget, switchTo: api.switchTo }),
}));

const CLUB = { name: "Club Démo", logoUrl: null, timezone: "Europe/Paris" };
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const href = (name: RegExp) => screen.getAllByRole("link", { name }).map((l) => l.getAttribute("href"));

/** Affiche l'accueil et attend que tout soit chargé ; ouvre ce qui est « Déjà fait » (replié ou non). */
async function show({ home = f.homeOf(), center = f.centerOf(), token = "as:l1" }: { home?: PublicHomeDto; center?: ActionCenterDto; token?: string } = {}) {
  api.token.value = token;
  api.home.mockResolvedValue(home);
  api.center.mockResolvedValue(center);
  render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
  await screen.findByRole("heading", { name: "Ta semaine au club" });
  await screen.findByRole("heading", { name: /^À faire/ });
  await waitFor(() => expect(api.board).toHaveBeenCalled());
  for (const button of screen.queryAllByRole("button", { name: /^Modifier/ })) fireEvent.click(button);
}

beforeEach(() => {
  window.localStorage.clear();
  for (const mock of [api.home, api.center, api.setDone, api.respond, api.seen, api.forget, api.switchTo]) mock.mockReset();
  api.board.mockReset().mockResolvedValue({ entries: [{ rank: 1, done: 4, licencie: { id: "l1", firstName: "Alix", lastName: "T", photoUrl: null } }] });
  api.checklist.mockReset().mockResolvedValue({ week: "2026-12-21", isCoach: false, items: [] });
  api.matches.mockReset().mockResolvedValue([]);
});
afterEach(cleanup);

/**
 * Relevé de l'accueil (design-plans/21-accueil.md) : un test par ligne, passé d'abord sur
 * l'écran d'avant la refonte. Rien ne doit disparaître sans l'accord du club.
 */
describe("Accueil : rien ne disparaît", () => {
  it("identité, équipes et rôles, boutons de l'équipe et du planning", async () => {
    await show({ home: f.COACH_HOME });
    expect(text()).toContain("Alix Testeur, coach U13 (F), coach U15 (M)");
    expect(href(/^Fiche équipe U13 \(F\)/)).toEqual(["/public/demo/equipes/t13"]);
    expect(href(/^Mon planning/)).toEqual(["/public/demo/planning"]);
  });

  it("prochain match : équipes, date, heure, côté, gymnase, journée, compétition, compte à rebours, lien", async () => {
    await show();
    const ticket = screen.getByRole("link", { name: /^Prochain match/ });
    expect(ticket.getAttribute("href")).toBe("/public/demo/matchs/m1");
    for (const part of ["U13 (F)", "Sète", "14:00", "à domicile", "Gymnase Clavel", "Journée 9", "Départementale féminine"]) expect(ticket.textContent).toContain(part);
    expect(ticket.textContent).toMatch(/samedi 10 janvier/i);
    expect(within(ticket).getByRole("timer")).toBeTruthy();
  });

  it("match reporté : pas de photo ni de compte à rebours, il reste dans l'agenda, barré", async () => {
    const base = f.homeOf();
    const first = base.upcoming[0]!;
    await show({ home: { ...base, upcoming: [{ ...first, match: { ...first.match, status: "postponed" } }, base.upcoming[1]!] } });
    expect(screen.getByRole("link", { name: /^Prochain match : U13 \(F\) à Agde/ })).toBeTruthy();
    const agenda = screen.getByRole("heading", { name: "Mon agenda" }).closest("section")!;
    expect(within(agenda).getByText("U13 (F) contre Sète").className).toContain("line-through");
    expect(agenda.textContent).toContain("Reporté");
  });

  it("joueur venu par un lien personnel : « Crée ton compte »", async () => {
    await show({ token: "lien-personnel" });
    expect(screen.getByText("Crée ton compte")).toBeTruthy();
    expect(href(/^Créer mon compte/)).toContain("/public/demo/compte");
  });

  it("checklist du coach : semaine, nombre, notes, retard, case à cocher", async () => {
    api.checklist.mockResolvedValue(f.checklistOf());
    api.setDone.mockResolvedValue(f.checklistOf({ items: f.checklistOf().items.map((i) => ({ ...i, done: true })) }));
    await show({ home: f.COACH_HOME });
    expect(await screen.findByRole("heading", { name: "Ma checklist" })).toBeTruthy();
    for (const part of ["Semaine du", "1 à faire", "Avant vendredi", "En retard", "Ranger le matériel"]) expect(text()).toContain(part);
    fireEvent.click(screen.getByRole("checkbox", { name: /Envoyer la composition/ }));
    expect(await screen.findByText("Tout est fait")).toBeTruthy();
  });

  it("« Ajouter un enfant » ouvre la recherche", async () => {
    await show({ center: f.centerOf({ canAddRelative: true }) });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un enfant" }));
    expect(await screen.findByText("Recherche d'un licencié")).toBeTruthy();
  });

  it("entraînement : trois réponses, horaires, lieu, « Horaire modifié »", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.trainingAction({ training: f.training("e1", f.U13, undefined, { isModified: true }) })] }) });
    const group = screen.getByRole("group", { name: "Réponse pour Lina" });
    expect(within(group).getAllByRole("button")).toHaveLength(3);
    for (const part of ["Entraînement, Lina", "18:30", "20:00", "Gymnase Clavel", "Horaire modifié"]) expect(text()).toContain(part);
    fireEvent.click(within(group).getAllByRole("button")[0]!);
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith("demo", "as:l1", "e1", "PRESENT"));
  });

  it("entraînement relancé : le message du coach, qui disparaît dès la réponse", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.trainingAction({ reminderMessage: "Il me faut ta réponse ce soir." })] }) });
    expect(text()).toContain("Relance de ton coachIl me faut ta réponse ce soir.");
    fireEvent.click(within(screen.getByRole("group", { name: "Réponse pour Lina" })).getAllByRole("button")[0]!);
    await waitFor(() => expect(text()).not.toContain("Il me faut ta réponse ce soir."));
  });

  it("disponibilité : match, date, côté, gymnase, relance, trois réponses", async () => {
    await show({ center: f.centerOf({ actions: [f.availabilityAction()] }) });
    for (const part of ["U13 (F) à Agde", "à l'extérieur", "Halle d'Agde", "Le coach attend ta réponse", "Lina est disponible pour ce match ?"]) expect(text()).toContain(part);
    expect(within(screen.getByRole("group", { name: "Disponibilité de Lina" })).getAllByRole("button")).toHaveLength(3);
  });

  it("convocation : rendez-vous, lieu et adresse, message, deux réponses, message complet", async () => {
    await show({ center: f.centerOf({ actions: [f.convocationAction()] }) });
    for (const part of ["Convocation, Lina", "13:00", "Devant la salle", "Gymnase Clavel", "1 rue du Test", "« Maillots rouges »", "Voir le message complet", "Convocation complète de Lina", "Le coach attend ta réponse"]) expect(text()).toContain(part);
    expect(screen.getByRole("button", { name: /Je confirme/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Lina ne pourra pas venir/ })).toBeTruthy();
  });

  it("convocation d'un match annulé : expliqué, sans bouton de réponse", async () => {
    await show({ center: f.centerOf({ actions: [f.convocationAction({ matchClosed: true })] }) });
    expect(screen.getByText("Match annulé ou indisponible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Je confirme/ })).toBeNull();
  });

  it("sondage : titre, question, pour qui, date de fin, relance, bouton ; clos en lecture seule", async () => {
    await show({ center: f.centerOf({ actions: [f.pollAction(), f.pollAction({ open: false, poll: { ...f.pollAction().poll, id: "p2", title: "Ancien sondage" } })] }) });
    for (const part of ["Sondage du club", "Stage de février", "Un stage vous intéresse ?", "Pour Lina", "Jusqu'au", "Le club attend ta réponse", "Ancien sondage", "Clos"]) expect(text()).toContain(part);
    expect(href(/^Répondre/)).toEqual(["/public/demo/sondages/p1"]);
    expect(href(/^Voir le sondage/)).toEqual(["/public/demo/sondages/p2"]);
  });

  it("maillots de la famille : match, consigne et « J'ai vu »", async () => {
    api.seen.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.laundryAction()] }) });
    expect(text()).toContain("Tu es en charge du lavage des maillots après le match.");
    fireEvent.click(screen.getByRole("button", { name: /J'ai vu/ }));
    await waitFor(() => expect(api.seen).toHaveBeenCalledWith("demo", "as:l1", "m1"));
  });

  it("coach, un match : convocation, table de marque et maillots, chacun avec son lien", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], actions: [f.coachMatchAction()] }) });
    for (const part of ["U13 (F) contre Sète", "Préparer la convocation", "8 disponibles", "3 sans réponse", "Table de marque", "1 poste rempli sur 3", "Maillots", "Lavage à attribuer"]) expect(text()).toContain(part);
    expect(href(/Préparer la convocation/)).toEqual(["/public/demo/matchs/m1/convocation"]);
    expect(href(/Table de marque/)).toEqual(["/public/demo/tables"]);
    expect(href(/Maillots/)).toEqual(["/public/demo/matchs/m1#vie-equipe"]);
  });

  it("coach : les trois étapes, et l'alerte quand le match a changé", async () => {
    const at = (id: string) => f.lifeMatch(id, f.U13, `Club ${id}`);
    await show({
      home: f.COACH_HOME,
      center: f.centerOf({
        people: [f.ALIX],
        actions: [
          f.coachMatchAction({ match: at("a"), stage: "ASK_AVAILABILITY", availabilityCounts: null }),
          f.coachMatchAction({ match: at("b"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: { convoked: 9, confirmed: 7, declined: 1, pending: 1 }, matchChanged: true, laundryAssigned: true }),
        ],
      }),
    });
    for (const part of ["Demander les disponibilités", "pas encore demandées", "Suivre les confirmations", "7 confirmés", "Le match a été modifié depuis l'envoi de la convocation.", "Lavage attribué"]) expect(text()).toContain(part);
  });

  it("coach : réponses au prochain entraînement, avec le lien vers la séance", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], actions: [f.coachTrainingAction()] }) });
    expect(text()).toContain("6 présents · 2 absents");
    expect(href(/Entraînement, U13 \(F\)/)).toEqual(["/public/demo/entrainements?equipe=t13&seance=e1"]);
  });

  it("ce qui est fait reste visible et modifiable", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.trainingAction({ currentResponse: "PRESENT" }), f.convocationAction({ currentResponse: "CONFIRMED" })] }) });
    expect(text()).toMatch(/Fait|Déjà fait/);
    expect(text()).toContain("Tout est à jour");
    const group = screen.getByRole("group", { name: "Réponse pour Lina" });
    expect(within(group).getAllByRole("button")[0]!.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(group).getAllByRole("button")[1]!);
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith("demo", "as:l1", "e1", "ABSENT"));
    expect(screen.getByRole("button", { name: /Je confirme/ })).toBeTruthy();
  });

  it("rien à faire : « Tout est à jour »", async () => {
    await show();
    expect(text()).toContain("Aucune réponse attendue pour le moment.");
  });

  it("aucune équipe associée : expliqué", async () => {
    await show({ home: f.homeOf({ teams: [], upcoming: [], recentResults: [] }), center: f.centerOf({ upcoming: [] }) });
    for (const part of ["Aucune équipe n'est encore associée à ton profil.", "Rien de prévu"]) expect(text()).toContain(part);
  });

  it("agenda : jour, début et fin, lieu, côté, journée, compétition, « Tu coaches », lien", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], upcoming: [f.trainingEvent("e1", f.U13), f.trainingEvent("e2", f.U15, { status: "cancelled" })] }) });
    const agenda = screen.getByRole("heading", { name: "Mon agenda" }).closest("section")!;
    const content = (agenda.textContent ?? "").replace(/\s+/g, " ");
    for (const part of ["Tes matchs à coacher et tes entraînements", "Mercredi 7 janvier", "2 rendez-vous", "18:30", "20:00", "Entraînement", "U13 (F)", "U15 (M)", "Gymnase Clavel", "Annulé", "Samedi 17 janvier", "11:00", "Agde", "Extérieur", "Halle d'Agde", "Journée 10", "Départementale féminine", "Tu coaches"]) expect(content).toContain(part);
    const links = within(agenda).getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(links).toEqual(expect.arrayContaining(["/public/demo/planning", "/public/demo/entrainements?equipe=t13&seance=e1", "/public/demo/matchs/m3"]));
  });

  it("agenda d'un joueur : la page Entraînements est réservée aux coachs, pas de lien", async () => {
    await show();
    expect(text()).toContain("Entraînement");
    expect(screen.queryAllByRole("link").some((l) => l.getAttribute("href")?.includes("/entrainements"))).toBe(false);
  });

  it("tables de marque : tenues, prévues, détail", async () => {
    await show({ home: f.COACH_HOME });
    const section = screen.getByRole("heading", { name: "Mes tables de marque" }).closest("section")!;
    await waitFor(() => expect(section.textContent).toContain("tables tenues cette saison"));
    for (const part of ["1 prévue", "Marqueur", "U15 (M)", "contre Lunel"]) expect(section.textContent).toContain(part);
    expect(within(section).getByRole("link").getAttribute("href")).toBe("/public/demo/tables");
  });

  it("derniers matchs : résultat, équipe, adversaire, score, lien", async () => {
    await show();
    const row = screen.getAllByRole("link").find((l) => l.getAttribute("href") === "/public/demo/matchs/r1")!;
    for (const part of ["Victoire", "U13 (F)", "contre Mauguio", "41 à 35"]) expect(row.textContent).toContain(part);
    expect(screen.getAllByRole("link").some((l) => l.getAttribute("href") === "/public/demo/matchs/r2" && l.textContent?.includes("Défaite"))).toBe(true);
  });

  it("raccourcis : autres équipes, entraînements, dérogations, tâches coachs, compte", async () => {
    await show({ home: { ...f.COACH_HOME, roles: { coach: true, coordinator: true, admin: true } } });
    const section = screen.getByRole("heading", { name: "Raccourcis" }).closest("section")!;
    expect(within(section).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/public/demo/equipes/t15", "/public/demo/entrainements", "/public/demo/sondages", "/public/demo/derogations/nouvelle", "/public/demo/derogations", "/public/demo/taches-coachs", "/public/demo/compte"]);
  });

  it("lien expiré : demander un nouveau lien", async () => {
    api.token.value = "lien-expire";
    api.home.mockRejectedValue(new ApiError(401, "PERSONAL_LINK_INVALID", "Lien expiré"));
    api.center.mockResolvedValue(f.centerOf());
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    fireEvent.click(await screen.findByRole("button", { name: "Demander un nouveau lien" }));
    expect(api.forget).toHaveBeenCalled();
  });
});

const LINA_ADAM = [f.LINA, f.ADAM];
const adamHome = f.homeOf({ licencie: { id: "l2", firstName: "Adam", lastName: "Exemple" }, teams: [{ ...f.U15, relation: "PLAYER" }], upcoming: [], recentResults: [{ match: f.played("r9", f.U15, "Ganges", 58, 49), relations: ["PLAYER"] }] });

describe("Accueil : fin des liens personnels", () => {
  it("entré avec un lien : créer son compte avant la date de l'API ; avec un compte : rien", async () => {
    await show({ home: f.homeOf({ personalLinkEndsOn: "2027-01-31" }) });
    expect(text()).toContain("Crée ton compte avant le 31 janvier");
    expect(screen.getByRole("link", { name: "Créer mon compte" }).getAttribute("href")).toBe("/public/demo/compte");
    cleanup();
    await show({ home: f.homeOf() });
    expect(text()).not.toContain("Crée ton compte avant");
  });
});

describe("Accueil : un onglet par personne", () => {
  const people = f.centerOf({
    people: LINA_ADAM,
    canAddRelative: true,
    actions: [f.trainingAction(), f.pollAction({ people: [{ licencieId: "l1", firstName: "Lina", currentResponse: null, reminded: false, reminderMessage: null }, { licencieId: "l2", firstName: "Adam", currentResponse: { optionIds: ["x"], textAnswer: null, updatedAt: "2026-12-01T10:00:00.000Z" }, reminded: false, reminderMessage: null }] }), f.trainingAction({ licencieId: "l2", firstName: "Adam", training: f.training("e2", f.U15) })],
    upcoming: [f.trainingEvent("e1", f.U13), f.trainingEvent("e2", f.U15, { forFirstNames: ["Adam"] })],
  });

  it("une seule personne : pas d'onglets", async () => {
    await show({ center: f.centerOf({ canAddRelative: true }) });
    expect(screen.queryByRole("navigation", { name: "Personnes suivies" })).toBeNull();
  });

  it("prénom, équipe et nombre à faire ; l'accueil ne montre que la personne ouverte", async () => {
    await show({ center: people });
    const nav = screen.getByRole("navigation", { name: "Personnes suivies" });
    expect(within(nav).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Lina, U13 (F), 2 à faire", "Adam, U15 (M), 1 à faire", "Ajouter un enfant"]);
    expect(within(nav).getByRole("button", { name: /^Lina/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("group", { name: "Réponse pour Lina" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Réponse pour Adam" })).toBeNull();
    const agenda = screen.getByRole("heading", { name: "Mon agenda" }).closest("section")!;
    expect(agenda.textContent).not.toContain("U15 (M)");
    expect(screen.getAllByRole("button", { name: "Ajouter un enfant" })).toHaveLength(1);
  });

  it("répondre met à jour le nombre de l'onglet", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: people });
    fireEvent.click(within(screen.getByRole("group", { name: "Réponse pour Lina" })).getAllByRole("button")[0]!);
    expect(await screen.findByRole("button", { name: "Lina, U13 (F), 1 à faire" })).toBeTruthy();
  });

  it("changer d'onglet : bon lien demandé, onglet marqué tout de suite, jamais les données de l'autre", async () => {
    window.localStorage.setItem("scsb:public-tokens:demo", JSON.stringify(["as:l1", "as:l2"]));
    api.token.value = "as:l1";
    api.home.mockImplementation((_slug: string, token: string) => Promise.resolve(token === "as:l2" ? adamHome : f.homeOf()));
    api.center.mockResolvedValue(people);
    const view = render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    fireEvent.click(await screen.findByRole("button", { name: /^Adam/ }));
    expect(api.switchTo).toHaveBeenCalledWith("as:l2");
    // Le fournisseur d'identité a changé de personne.
    api.token.value = "as:l2";
    view.rerender(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByText(/contre Ganges$/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Adam/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByText(/contre Mauguio$/)).toBeNull();
    expect(screen.getByRole("group", { name: "Réponse pour Adam" })).toBeTruthy();
  });

  it("coach qui a un enfant : « Coach » d'un côté, l'enfant de l'autre", async () => {
    const child = { ...f.LINA, licencieId: "l2", tokenIndex: 1 };
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX, child], actions: [f.coachMatchAction(), f.trainingAction({ licencieId: "l2" })] }) });
    expect(screen.getByRole("button", { name: "Alix, Coach, 1 à faire" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Lina, U13 (F), 1 à faire" })).toBeTruthy();
    expect(text()).toContain("Préparer la convocation");
    expect(screen.queryByRole("group", { name: "Réponse pour Lina" })).toBeNull();
  });
});

describe("Accueil : bilan de la saison par équipe", () => {
  it("une ligne par équipe de la personne : victoires, défaites, pourcentage, cases, plus large victoire", async () => {
    api.matches.mockImplementation((_slug: string, p: { teamId: string }) => Promise.resolve(p.teamId === "t13" ? [f.played("a", f.U13, "Jacou", 50, 38), f.played("b", f.U13, "Lattes", 30, 44), f.played("c", f.U13, "Mauguio", 41, 35)] : [f.played("d", f.U15, "Ganges", 40, 58)]));
    await show({ home: f.COACH_HOME });
    const section = (await screen.findByRole("heading", { name: "Bilan de la saison" })).closest("section")!;
    await waitFor(() => expect(within(section).getByText("U15 (M)")).toBeTruthy());
    const content = (section.textContent ?? "").replace(/\s+/g, " ");
    for (const part of ["U13 (F)", "67 % de victoires", "Plus large victoire +12 contre Jacou", "0 % de victoires"]) expect(content).toContain(part);
    expect(within(section).getByRole("link", { name: "Défaite 30 : 44 contre Lattes" }).getAttribute("href")).toBe("/public/demo/matchs/b");
    expect(api.matches.mock.calls.map((c) => c[1].teamId).sort()).toEqual(["t13", "t15"]);
  });

  it("deux équipes suivies, une seule a joué : on dit laquelle", async () => {
    api.matches.mockImplementation((_slug: string, p: { teamId: string }) => Promise.resolve(p.teamId === "t13" ? [f.played("a", f.U13, "Jacou", 50, 38)] : []));
    await show({ home: f.COACH_HOME });
    const section = (await screen.findByRole("heading", { name: "Bilan de la saison" })).closest("section")!;
    expect(within(section).getByRole("heading", { name: "U13 (F)" }).className).not.toContain("sr-only");
  });

  it("aucun match joué, ou panne : pas de bilan, le reste de l'accueil s'affiche", async () => {
    api.matches.mockImplementation((_slug: string, p: { teamId: string }) => (p.teamId === "t13" ? Promise.resolve([]) : Promise.reject(new Error("réseau"))));
    await show({ home: f.COACH_HOME });
    expect(screen.queryByText("Bilan de la saison")).toBeNull();
    expect(screen.getByRole("heading", { name: "Mon agenda" })).toBeTruthy();
  });
});

describe("Accueil : comptes et pannes", () => {
  it("coach : plus de message « Crée ton compte », le raccourci reste", async () => {
    await show({ home: f.COACH_HOME, token: "lien-coach" });
    expect(screen.queryByText("Crée ton compte")).toBeNull();
    expect(href(/^Créer mon compte/)).toEqual(["/public/demo/compte"]);
  });

  it("« Créer un sondage » en haut pour un coach, jamais pour un joueur", async () => {
    await show({ home: f.COACH_HOME });
    expect(href(/^Créer un sondage/)).toEqual(["/public/demo/sondages/nouveau"]);
    cleanup();
    await show();
    expect(screen.queryByRole("link", { name: /sondage/i })).toBeNull();
  });

  it("accueil indisponible : « Réessayer » recharge", async () => {
    api.token.value = "as:l1";
    api.home.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(f.homeOf());
    api.center.mockResolvedValue(f.centerOf());
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByText("Accueil indisponible")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Mon agenda")).toBeTruthy();
  });

  it("checklist en panne : signalée au coach seulement", async () => {
    api.checklist.mockRejectedValue(new Error("réseau"));
    await show({ home: f.COACH_HOME });
    expect(await screen.findByText("Ta checklist de la semaine n'a pas pu être chargée")).toBeTruthy();
    cleanup();
    await show();
    expect(screen.queryByText("Ta checklist de la semaine n'a pas pu être chargée")).toBeNull();
  });
});
