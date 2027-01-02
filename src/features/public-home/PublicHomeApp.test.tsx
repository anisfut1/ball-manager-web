// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import { PublicHomeApp } from "./PublicHomeApp";
import * as f from "./home.fixtures";

const api = vi.hoisted(() => ({ home: vi.fn(), board: vi.fn(), center: vi.fn(), checklist: vi.fn(), setDone: vi.fn(), matches: vi.fn(), respond: vi.fn(), seen: vi.fn(), forget: vi.fn(), switchTo: vi.fn(), token: { value: "as:l1" }, viewer: { value: null as unknown } }));
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: api.home }));
vi.mock("@/lib/api/publicTables", () => ({ getMemberTableLeaderboard: api.board }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicMatches: api.matches }));
vi.mock("@/server/actions/auth", () => ({ openClubSpaceAction: vi.fn() }));
vi.mock("@/lib/api/coachTasks", () => ({ getMyCoachChecklist: api.checklist, setCoachTaskDone: api.setDone }));
vi.mock("@/lib/api/teamLife", () => ({ publicTeamLife: { actionCenter: api.center, respond: api.respond, respondAvailability: api.respond, respondConvocation: api.respond, markLaundrySeen: api.seen } }));
vi.mock("@/features/licensed-access/LicensedSearchCard", () => ({ LicensedSearchCard: () => <p>Recherche d&apos;un licencié</p> }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: () => <p>Porte d&apos;accès</p> }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({
  usePublicIdentity: () => ({ identity: { token: api.token.value, licencie: { id: api.token.value === "as:l2" ? "l2" : "l1", firstName: "Lina", lastName: "Exemple" } }, forget: api.forget, switchTo: api.switchTo, viewer: api.viewer.value }),
}));

const CLUB = { name: "Club Démo", logoUrl: null, timezone: "Europe/Paris" };
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const href = (name: RegExp) => screen.getAllByRole("link", { name }).map((l) => l.getAttribute("href"));

const planning = () => screen.getByRole("heading", { name: /^Mon planning/ }).closest("section")!;
const season = () => screen.findByRole("region", { name: "La saison" });
/** Lignes du planning (celles d'un jour, pas les jours eux-mêmes). */
const rows = () => within(planning()).getAllByRole("listitem").filter((li) => !li.querySelector("li"));
const row = (part: string | RegExp) => rows().find((li) => (typeof part === "string" ? li.textContent?.includes(part) : part.test(li.textContent ?? "")))!;
/** Sous la photo : ce que le prochain match attend de la personne. */
const nextPanel = () => screen.getByRole("link", { name: /^Prochain match/ }).parentElement!;

/** Affiche l'accueil et attend que tout soit chargé. */
async function show({ home = f.homeOf(), center = f.centerOf(), token = "as:l1" }: { home?: PublicHomeDto; center?: ActionCenterDto; token?: string } = {}) {
  api.token.value = token;
  api.home.mockResolvedValue(home);
  api.center.mockResolvedValue(center);
  render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
  await screen.findByRole("heading", { name: "Ta semaine au club" });
  await screen.findByRole("heading", { name: /^Mon planning/ });
  await waitFor(() => expect(api.board).toHaveBeenCalled());
}

beforeEach(() => {
  api.viewer.value = null;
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
  it("une seule personne : nom, équipes et rôles", async () => {
    await show({ home: f.COACH_HOME });
    expect(text()).toContain("Alix Testeur, coach U13 (F), coach U15 (M)");
  });

  it("prochain match : équipes, date, heure, côté, gymnase, journée, compétition, compte à rebours, lien", async () => {
    await show();
    const ticket = screen.getByRole("link", { name: /^Prochain match/ });
    expect(ticket.getAttribute("href")).toBe("/public/demo/matchs/m1");
    for (const part of ["U13 (F)", "Sète", "14:00", "à domicile", "Gymnase Clavel", "Journée 9", "Départementale féminine"]) expect(ticket.textContent).toContain(part);
    expect(ticket.textContent).toMatch(/samedi 10 janvier/i);
    expect(ticket.getAttribute("aria-label")).toBe("Prochain match : U13 (F) contre Sète, samedi 10 janvier à 14:00, Gymnase Clavel, à domicile");
    expect(ticket.textContent).toMatch(/U13 \(F\)vs.*Sète/);
    expect(within(ticket).getByRole("timer")).toBeTruthy();
  });

  it("match reporté : pas de photo ni de compte à rebours, il reste dans la liste, barré", async () => {
    const base = f.homeOf();
    const first = base.upcoming[0]!;
    await show({ home: { ...base, upcoming: [{ ...first, match: { ...first.match, status: "postponed" } }, base.upcoming[1]!] } });
    expect(screen.getByRole("link", { name: /^Prochain match : U13 \(F\) à Agde/ })).toBeTruthy();
    expect(within(planning()).getByText("Contre Sète").className).toContain("line-through");
    expect(planning().textContent).toContain("Reporté");
  });

  it("joueur venu par un lien personnel : « Crée ton compte »", async () => {
    await show({ token: "lien-personnel" });
    expect(screen.getByText("Crée ton compte")).toBeTruthy();
    expect(href(/^Créer mon compte/)).toContain("/public/demo/compte");
  });

  it("checklist du coach : repliée, puis semaine, notes, retard, case à cocher", async () => {
    api.checklist.mockResolvedValue(f.checklistOf());
    api.setDone.mockResolvedValue(f.checklistOf({ items: f.checklistOf().items.map((i) => ({ ...i, done: true })) }));
    await show({ home: f.COACH_HOME });
    const toggle = await screen.findByRole("button", { name: /^Ma checklist/ });
    expect(toggle.textContent).toContain("1 à faire cette semaine, 1 en retard");
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(toggle);
    for (const part of ["Semaine du", "Avant vendredi", "En retard", "Ranger le matériel"]) expect(text()).toContain(part);
    fireEvent.click(screen.getByRole("checkbox", { name: /Envoyer la composition/ }));
    expect(await screen.findByText("Tout est fait cette semaine")).toBeTruthy();
  });

  it("« Administration du club » pour qui a un accès, jamais pour les autres", async () => {
    api.viewer.value = { clubAccess: true, clubSession: true, isClubAdmin: true };
    await show();
    expect(href(/^Administration du club/)).toEqual(["/c/demo/dashboard"]);
    cleanup();
    api.viewer.value = { clubAccess: false, clubSession: false, isClubAdmin: false };
    await show();
    expect(text()).not.toContain("Administration du club");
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
    for (const part of ["Entraînement", "18:30", "20:00", "Gymnase Clavel", "Horaire modifié"]) expect(text()).toContain(part);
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

  it("disponibilité : match, gymnase, relance, trois réponses", async () => {
    await show({ center: f.centerOf({ actions: [f.availabilityAction()] }) });
    for (const part of ["À Agde", "Halle d'Agde", "Le coach attend ta réponse", "Lina est disponible ?"]) expect(text()).toContain(part);
    expect(within(screen.getByRole("group", { name: "Disponibilité de Lina" })).getAllByRole("button")).toHaveLength(3);
  });

  it("convocation : rendez-vous, lieu et adresse, message, deux réponses, message complet", async () => {
    await show({ center: f.centerOf({ actions: [f.convocationAction()] }) });
    for (const part of ["Lina a une convocation, le coach attend ta réponse", "Rendez-vous 13:00, Devant la salle", "Gymnase Clavel, 1 rue du Test", "« Maillots rouges »", "Voir le message complet", "Convocation complète de Lina"]) expect(nextPanel().textContent?.replace(/\s/g, " ")).toContain(part);
    expect(screen.getByRole("button", { name: /Je confirme/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ne pourra pas venir" })).toBeTruthy();
  });

  it("convocation d'un match annulé : expliqué, sans bouton de réponse", async () => {
    await show({ center: f.centerOf({ actions: [f.convocationAction({ matchClosed: true })] }) });
    expect(screen.getByText("Match annulé ou indisponible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Je confirme/ })).toBeNull();
  });

  it("sondage : titre, question, date de fin, relance ; clos en dernier, lecture seule", async () => {
    await show({ center: f.centerOf({ actions: [f.pollAction({ open: false, poll: { ...f.pollAction().poll, id: "p2", title: "Ancien sondage" } }), f.pollAction()] }) });
    const polls = screen.getByRole("region", { name: "Sondages" });
    const links = within(polls).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/public/demo/sondages/p1", "/public/demo/sondages/p2"]);
    for (const part of ["Sondage : Stage de février", "Un stage vous intéresse ?", "À répondre avant le 1 février", "Le club attend ta réponse"]) expect(links[0]!.textContent).toContain(part);
    expect(links[1]!.textContent).toContain("Clos, visible jusqu'au");
  });

  it("maillots de la famille : match, consigne et « J'ai vu »", async () => {
    api.seen.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.laundryAction()] }) });
    expect(text()).toContain("Maillots : c'est ton tourLavage après le match");
    fireEvent.click(screen.getByRole("button", { name: /J'ai vu/ }));
    await waitFor(() => expect(api.seen).toHaveBeenCalledWith("demo", "as:l1", "m1"));
  });

  it("coach, le prochain match : chiffres, ce qui manque, et un seul bouton sous la photo", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], actions: [f.coachMatchAction()] }) });
    for (const part of ["8 disponibles", "3 sans réponse, 2 indisponibles", "Table : 1 poste sur 3", "Maillots à attribuer"]) expect(nextPanel().textContent).toContain(part);
    const buttons = within(nextPanel()).getAllByRole("link").slice(1);
    expect(buttons.map((l) => [l.textContent, l.getAttribute("aria-label"), l.getAttribute("href")])).toEqual([["Préparer", "Préparer la convocation, U13 (F) contre Sète", "/public/demo/matchs/m1/convocation"]]);
    expect(rows().some((li) => li.textContent?.includes("Sète"))).toBe(false);
  });

  it("coach, dans la liste : une ligne par match, une phrase, l'action du moment ; un seul bouton noir par jour", async () => {
    const at = (id: string) => f.lifeMatch(id, f.U13, `Club ${id}`, { startsAt: "2099-01-24T13:00:00.000Z" });
    const sent = { convoked: 9, confirmed: 7, declined: 0, pending: 0 };
    await show({
      home: f.COACH_HOME,
      center: f.centerOf({
        people: [f.ALIX],
        actions: [
          f.coachMatchAction({ match: at("a"), stage: "ASK_AVAILABILITY", availabilityCounts: null }),
          f.coachMatchAction({ match: at("b"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: { ...sent, pending: 2 }, matchChanged: true, laundryAssigned: true }),
          f.coachMatchAction({ match: at("c"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: { ...sent, pending: 2 } }),
          f.coachMatchAction({ match: at("d"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: sent, laundryAssigned: true }),
          f.coachMatchAction({ match: at("e"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: sent, tables: null }),
          f.coachMatchAction({ match: at("g"), stage: "CONVOCATION_SENT", availabilityCounts: null, convocationCounts: sent, tables: null, laundryAssigned: true }),
        ],
      }),
    });
    const step = (id: string) => within(row(`Club ${id}`)).getAllByRole("link").slice(1).map((l) => [l.textContent, l.getAttribute("href")]);
    expect(step("a")).toEqual([["Demander", "/public/demo/matchs/a#vie-equipe"]]);
    expect(step("b")).toEqual([["Mettre à jour", "/public/demo/matchs/b#vie-equipe"]]);
    expect(step("c")).toEqual([["Relancer", "/public/demo/matchs/c#vie-equipe"]]);
    expect(step("d")).toEqual([["Compléter", "/public/demo/tables?match=d"]]);
    expect(step("e")).toEqual([["Choisir", "/public/demo/matchs/e#vie-equipe"]]);
    expect(step("g")).toEqual([]);
    expect(row("Club a").textContent).toContain("Gymnase ClavelDisponibilités à demander");
    expect(row("Club b").textContent).toContain("Le match a été modifié depuis l'envoi de la convocation.");
    expect(row("Club c").textContent).toContain("7 confirmés sur 9. Table : 1 poste sur 3. Maillots à attribuer");
    expect(row("Club g").textContent).toContain("7 confirmés sur 9. Maillots faits");
    expect(within(row("Club a")).getAllByRole("link")[0]!.getAttribute("href")).toBe("/public/demo/matchs/a");
    const black = within(planning()).getAllByRole("link").filter((l) => /\bbg-foreground\b/.test(l.className));
    expect(black.map((l) => l.textContent)).toEqual(["Demander"]);
  });

  it("coach : réponses au prochain entraînement, avec le lien vers la séance", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], actions: [f.coachTrainingAction()] }) });
    expect(row("Entraînement U13 (F)").textContent).toContain("Gymnase Clavel6 présents, 2 absents, 1 incertain, 3 sans réponse");
    expect(within(row("Entraînement U13 (F)")).getByRole("link").getAttribute("href")).toBe("/public/demo/entrainements?equipe=t13&seance=e1");
  });

  it("aucune équipe associée : expliqué", async () => {
    await show({ home: f.homeOf({ teams: [], upcoming: [], recentResults: [] }), center: f.centerOf({ upcoming: [] }) });
    for (const part of ["Aucune équipe n'est encore associée à ton profil.", "Rien de prévu"]) expect(text()).toContain(part);
  });

  it("liste : jour, début et fin, lieu, annulé avec son motif, liens", async () => {
    await show({ home: f.COACH_HOME, center: f.centerOf({ people: [f.ALIX], upcoming: [f.trainingEvent("e1", f.U13), f.trainingEvent("e2", f.U15, { status: "cancelled", cancelReason: "Salle fermée" })] }) });
    const content = (planning().textContent ?? "").replace(/\s+/g, " ");
    for (const part of ["Mercredi 7 janvier", "18:30", "20:00", "Entraînement U13 (F)", "Entraînement U15 (M)", "Gymnase Clavel", "Annulé", "Motif : Salle fermée", "Samedi 17 janvier", "11:00", "U13 (F) à Agde", "Halle d'Agde"]) expect(content).toContain(part);
    const links = within(planning()).getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(links).toEqual(["/public/demo/planning", "/public/demo/entrainements?equipe=t13&seance=e1", "/public/demo/entrainements?equipe=t15&seance=e2", "/public/demo/matchs/m3", "/public/demo/tables?match=m4"]);
  });

  it("joue et coache : chaque ligne dit à quel titre", async () => {
    await show({ home: { ...f.COACH_HOME, teams: [{ ...f.U13, relation: "COACH" }, { ...f.U15, relation: "PLAYER" }] }, center: f.centerOf({ people: [{ ...f.ALIX, coachTeams: [f.U13], playerTeams: [f.U15] }], upcoming: [f.trainingEvent("e1", f.U13), f.trainingEvent("e2", f.U15)] }) });
    expect(row("Entraînement U13 (F)").textContent).toContain("Tu coaches");
    expect(row("Entraînement U15 (M)").textContent).toContain("Ton équipe");
  });

  it("joueur : la page Entraînements est réservée aux coachs, pas de lien", async () => {
    await show();
    expect(row("Entraînement")).toBeTruthy();
    expect(screen.queryAllByRole("link").some((l) => l.getAttribute("href")?.includes("/entrainements"))).toBe(false);
  });

  it("tables de marque prévues : sur leur jour, ou avec le match quand il y est déjà", async () => {
    const duty = f.COACH_HOME.tableDuties[0]!;
    await show({ home: { ...f.COACH_HOME, tableDuties: [duty, { ...duty, matchId: "m3", role: "REFEREE" }, { ...duty, matchId: "m1", role: "TIMEKEEPER" }] } });
    expect(row("Lunel").textContent).toContain("Tu es marqueur");
    expect(within(row("Lunel")).getByRole("link").getAttribute("href")).toBe("/public/demo/tables?match=m4");
    expect(within(row("Agde")).getByRole("link", { name: /^Tu es arbitre/ }).getAttribute("href")).toBe("/public/demo/tables?match=m3");
    expect(within(nextPanel()).getByRole("link", { name: /^Tu es chronométreur/ }).getAttribute("href")).toBe("/public/demo/tables?match=m1");
    expect(rows().filter((li) => li.textContent?.includes("Agde"))).toHaveLength(1);
    expect(nextPanel().textContent).toContain("Tu es chronométreur");
  });

  it("derniers matchs : résultat, équipe, adversaire, score, lien", async () => {
    await show();
    const card = screen.getAllByRole("link").find((l) => l.getAttribute("href") === "/public/demo/matchs/r1")!;
    for (const part of ["Victoire", "U13 (F)", "contre Mauguio", "41 à 35"]) expect(card.textContent).toContain(part);
    expect(screen.getAllByRole("link").some((l) => l.getAttribute("href") === "/public/demo/matchs/r2" && l.textContent?.includes("Défaite"))).toBe(true);
  });

  it("raccourcis : sondage, autres équipes, entraînements, dérogations, tâches coachs ; aucun pour une famille", async () => {
    await show({ home: { ...f.COACH_HOME, roles: { coach: true, coordinator: true, admin: true } } });
    const section = screen.getByRole("heading", { name: "Raccourcis" }).closest("section")!;
    expect(within(section).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/public/demo/sondages/nouveau", "/public/demo/equipes/t15", "/public/demo/entrainements", "/public/demo/sondages", "/public/demo/derogations/nouvelle", "/public/demo/derogations", "/public/demo/taches-coachs"]);
    cleanup();
    await show();
    expect(screen.queryByRole("heading", { name: "Raccourcis" })).toBeNull();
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

describe("Accueil : une seule liste, réponses comprises (plan 42)", () => {
  it("aucun doublon : même match et même séance, une seule entrée ; le prochain match n'est que sous la photo", async () => {
    await show({ center: f.centerOf({ actions: [f.trainingAction(), f.availabilityAction(), f.convocationAction(), f.laundryAction()], upcoming: [f.trainingEvent("e1", f.U13), { ...f.trainingEvent("m3", f.U13), kind: "MATCH", title: "Agde" }] }) });
    expect(rows().map((li) => li.textContent?.replace(/\s+/g, " "))).toEqual([expect.stringContaining("Entraînement"), expect.stringContaining("À Agde")]);
    for (const part of ["Lina a une convocation", "Maillots : c'est ton tour"]) expect(nextPanel().textContent).toContain(part);
    expect(planning().textContent).not.toMatch(/Sète|convocation|Maillots/);
    expect(within(planning()).getByRole("heading", { level: 2 }).textContent).toBe("Mon planning 2 réponses attendues");
  });

  it("une action sans entrée d'agenda s'affiche quand même", async () => {
    await show({ center: f.centerOf({ upcoming: [], actions: [f.trainingAction({ training: f.training("x", f.U13) }), f.convocationAction({ match: f.lifeMatch("m9", f.U13, "Union du Lac", { startsAt: "2099-01-24T13:00:00.000Z" }) })] }) });
    expect(row("Entraînement")).toBeTruthy();
    expect(row("Contre Union du Lac").textContent).toContain("Lina a une convocation");
    // Heure du match changée depuis l'envoi : l'ancienne est dite.
    expect(row("Contre Union du Lac").textContent).toContain("Annoncé dans la convocation : Sam. 10 janv., 14:00");
  });

  it("répondre dans la liste : la réponse reste en place, en mots, et « Modifier » rouvre les boutons", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.trainingAction()] }) });
    fireEvent.click(screen.getByRole("button", { name: "Présent·e" }));
    const modify = await screen.findByRole("button", { name: "Modifier : Entraînement, Présent·e" });
    expect(row("Entraînement").textContent).toContain("Présent·e, Gymnase Clavel");
    expect(screen.queryByRole("group")).toBeNull();
    expect(document.activeElement).toBe(modify);
    expect(text()).not.toContain("attendue");
    await waitFor(() => expect(api.respond).toHaveBeenCalledTimes(1));
    fireEvent.click(modify);
    const group = screen.getByRole("group", { name: "Réponse pour Lina" });
    expect(document.activeElement).toBe(within(group).getByRole("button", { name: "Présent·e", pressed: true }));
    // La même réponse : rien ne repart.
    fireEvent.click(within(group).getByRole("button", { name: "Présent·e" }));
    fireEvent.click(screen.getByRole("button", { name: /^Modifier/ }));
    fireEvent.click(screen.getByRole("button", { name: "Absent·e" }));
    await waitFor(() => expect(api.respond.mock.calls).toEqual([["demo", "as:l1", "e1", "PRESENT"], ["demo", "as:l1", "e1", "ABSENT"]]));
  });

  it("répondre sous la photo : convocation confirmée, le rendez-vous reste", async () => {
    api.respond.mockResolvedValue({});
    await show({ center: f.centerOf({ actions: [f.convocationAction()] }) });
    fireEvent.click(within(nextPanel()).getByRole("button", { name: "Je confirme" }));
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith("demo", "as:l1", "m1", "CONFIRMED"));
    expect(nextPanel().textContent).toContain("Lina : Présence confirmée");
    expect(nextPanel().textContent).toContain("Rendez-vous 13:00");
    expect(within(nextPanel()).getByRole("button", { name: /^Modifier : convocation/ })).toBeTruthy();
  });

  it("réponse non partie : dite sous la ligne, l'ancienne revient", async () => {
    api.respond.mockRejectedValue(new Error("réseau"));
    await show({ center: f.centerOf({ actions: [f.trainingAction({ currentResponse: "PRESENT" })] }) });
    fireEvent.click(screen.getByRole("button", { name: /^Modifier/ }));
    fireEvent.click(screen.getByRole("button", { name: "Absent·e" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Réponse non enregistrée");
    expect(row("Entraînement").textContent).toContain("Présent·e");
    expect(row("Entraînement").contains(screen.getByRole("alert"))).toBe(true);
    // Les boutons sont revenus, l'ancienne réponse choisie, et le focus avec.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Présent·e", pressed: true }));
  });

  it("première réponse non partie : le focus revient sur les boutons", async () => {
    api.respond.mockRejectedValue(new Error("réseau"));
    await show({ center: f.centerOf({ actions: [f.trainingAction()] }) });
    fireEvent.click(screen.getByRole("button", { name: "Absent·e" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("group", { name: "Réponse pour Lina" }).contains(document.activeElement)).toBe(true);
  });

  it("coache et joue le même match : la réponse demandée et l'action du coach, les deux", async () => {
    const at = f.lifeMatch("m3", f.U13, "Agde", { isHome: false });
    const center = (action: ActionCenterDto["actions"][number]) => f.centerOf({ people: [{ ...f.ALIX, playerTeams: [f.U13] }], actions: [f.coachMatchAction({ match: at }), action] });
    await show({ home: f.COACH_HOME, center: center(f.availabilityAction({ match: at })) });
    expect(within(row("Agde")).getByRole("group", { name: "Disponibilité de Lina" })).toBeTruthy();
    expect(within(row("Agde")).getByRole("link", { name: /^Préparer la convocation/ })).toBeTruthy();
    cleanup();
    await show({ home: f.COACH_HOME, center: center(f.convocationAction({ match: at })) });
    // « Je confirme » est le seul bouton noir.
    expect(within(row("Agde")).getByRole("button", { name: "Je confirme" }).className).toContain("bg-foreground");
    expect(within(row("Agde")).getByRole("link", { name: /^Préparer la convocation/ }).className).not.toMatch(/\bbg-foreground\b/);
  });

  it("rien à dire pour le prochain match : la photo seule", async () => {
    await show();
    expect(nextPanel().children).toHaveLength(1);
  });

  it("réponses en panne : on le dit, le planning s'affiche, « Réessayer » recharge", async () => {
    api.token.value = "as:l1";
    api.home.mockResolvedValue(f.homeOf());
    api.center.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(f.centerOf({ actions: [f.trainingAction()] }));
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByText("Réponses indisponibles")).toBeTruthy();
    expect(row("À Agde")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("group", { name: "Réponse pour Lina" })).toBeTruthy();
    expect(screen.queryByText("Réponses indisponibles")).toBeNull();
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
    expect(within(nav).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent?.trim())).toEqual(["Lina, U13 (F), 2 à faire", "Adam, U15 (M), 1 à faire", "Ajouter un enfant"]);
    expect(within(nav).getByRole("button", { name: /^Lina/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("group", { name: "Réponse pour Lina" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Réponse pour Adam" })).toBeNull();
    expect(rows().filter((li) => li.textContent?.includes("Entraînement"))).toHaveLength(1);
    expect(text()).not.toContain("Lina Exemple, joue");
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
    expect(screen.getByRole("link", { name: /^Préparer la convocation/ })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Réponse pour Lina" })).toBeNull();
  });
});

describe("Accueil : la saison", () => {
  it("une ligne par équipe qui a joué, vers ses résultats ; puis les tables tenues et le rang", async () => {
    api.matches.mockImplementation((_slug: string, p: { teamId: string }) => Promise.resolve(p.teamId === "t13" ? [f.played("a", f.U13, "Jacou", 50, 38), f.played("b", f.U13, "Lattes", 30, 44), f.played("c", f.U13, "Mauguio", 41, 35)] : []));
    await show({ home: f.COACH_HOME });
    const card = await season();
    await waitFor(() => expect(within(card).getAllByRole("link")).toHaveLength(2));
    const [team, tables] = within(card).getAllByRole("link");
    expect(team!.getAttribute("href")).toBe("/public/demo/resultats?equipe=u13-f");
    expect(team!.textContent).toContain("U13 (F)2 victoires, 1 défaite");
    expect(within(team!).getByLabelText(/^Forme : /)).toBeTruthy();
    expect([tables!.textContent, tables!.getAttribute("href")]).toEqual(["Tables de marque4 tenues, en tête du club", "/public/demo/tables"]);
    expect(api.board).toHaveBeenCalledWith("demo", "as:l1");
    expect(api.matches.mock.calls.map((c) => c[1].teamId).sort()).toEqual(["t13", "t15"]);
  });

  it("aucune table tenue : on le dit, sans rang", async () => {
    api.board.mockResolvedValue({ entries: [] });
    await show();
    expect((await season()).textContent).toContain("Aucune tenue cette saison");
  });

  it("pannes : pas de ligne, le reste de l'accueil s'affiche", async () => {
    api.matches.mockRejectedValue(new Error("réseau"));
    api.board.mockRejectedValue(new Error("réseau"));
    await show({ home: f.COACH_HOME });
    await waitFor(() => expect(screen.queryByRole("region", { name: "La saison" })).toBeNull());
    expect(planning()).toBeTruthy();
  });
});

describe("Accueil : comptes et pannes", () => {
  it("coach : plus de message « Crée ton compte », le raccourci reste", async () => {
    await show({ home: f.COACH_HOME, token: "lien-coach" });
    expect(screen.queryByText("Crée ton compte")).toBeNull();
    expect(href(/^Créer mon compte/)).toEqual(["/public/demo/compte"]);
  });

  it("« Nouveau sondage » pour un coach, jamais pour un joueur", async () => {
    await show({ home: f.COACH_HOME });
    expect(href(/^Nouveau sondage/)).toEqual(["/public/demo/sondages/nouveau"]);
    cleanup();
    await show();
    expect(screen.queryByRole("link", { name: /sondage/i })).toBeNull();
  });

  it("accueil indisponible : « Réessayer » recharge", async () => {
    api.token.value = "as:l1";
    let answer: (home: PublicHomeDto) => void = () => undefined;
    api.home.mockRejectedValueOnce(new Error("réseau")).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    api.center.mockResolvedValue(f.centerOf({ actions: [f.trainingAction()] }));
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByText("Accueil indisponible")).toBeTruthy();
    // Ce que l'autre lecture a dit reste utilisable, aussi pendant « Réessayer » : jamais de retour au gris.
    expect(await screen.findByRole("group", { name: "Réponse pour Lina" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(screen.getByText("Accueil indisponible")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Réponse pour Lina" })).toBeTruthy();
    expect(document.querySelector('[data-loading="page"]')).toBeNull();
    await act(async () => answer(f.homeOf()));
    expect(screen.queryByText("Accueil indisponible")).toBeNull();
    expect(screen.getByRole("link", { name: /^Prochain match/ })).toBeTruthy();
  });

  it("une seule lecture arrivée : on voit ce qu'elle dit, jamais « Rien de prévu »", async () => {
    const pending = new Promise<never>(() => undefined);
    api.token.value = "as:l1";
    api.home.mockResolvedValue(f.homeOf({ upcoming: [f.homeOf().upcoming[0]!] }));
    api.center.mockReturnValue(pending);
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByRole("link", { name: /^Prochain match/ })).toBeTruthy();
    expect(text()).not.toContain("Rien d'autre de prévu");
    cleanup();
    api.home.mockReturnValue(pending);
    api.center.mockResolvedValue(f.centerOf({ upcoming: [] }));
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByRole("heading", { name: /^Mon planning/ })).toBeTruthy();
    expect(text()).not.toMatch(/Rien de prévu|Aucune équipe/);
  });

  it("accueil rechargé : tout revient", async () => {
    api.token.value = "as:l1";
    api.home.mockResolvedValue(f.homeOf());
    api.center.mockResolvedValue(f.centerOf());
    render(<PublicHomeApp clubSlug="demo" club={CLUB} />);
    expect(await screen.findByRole("heading", { name: "Mon planning" })).toBeTruthy();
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
