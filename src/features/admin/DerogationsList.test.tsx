// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DerogationListItemDto } from "@/lib/api/derogations";

const { respond, refresh } = vi.hoisted(() => ({ respond: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { derogations: { respond } } }));

import { DerogationsList } from "./DerogationsList";

const item = (over: Partial<DerogationListItemDto>): DerogationListItemDto => ({
  id: "d1", matchId: "m1", numero: "9538", opponentName: "AGDE", matchDatetime: "2027-01-16T14:00:00Z", categoryLabel: "U15", teamName: "U15 F", isHome: true, venueLabel: "GYMNASE LE LIDO", scheduleConflict: null, response: null,
  actionRequired: false, etat: "En Cours", dateDepot: "20/12/2026", dateDerogation: null, dateRencontre: "16/01/2027", heure: "15:00", domicile: "CLUB DEMO", visiteur: "AGDE BASKET", demandeur: "Visiteur", motif: null, dateRencontreDemandee: null, heureDemandee: null,
  adversaire: null, dateReponse: null, acceptation: null, motifRefus: null, modifierDate: null, modifierHoraire: null, modifierSalle: null, salleDemandee: null, inverserRencontre: null, inverserEquipe: null, checkedAt: "2026-12-25T09:00:00Z", ...over,
});
const ASKED = item({ actionRequired: true, motif: "Gymnase occupé", modifierDate: true, modifierHoraire: true, dateRencontreDemandee: "17/01/2027", heureDemandee: "11:00", scheduleConflict: { matchId: "x", numero: "1522", opponentName: "FRONTIGNAN", matchDatetime: "2027-01-17T09:30:00Z", teamName: "SM1", venueLabel: "GYMNASE LE LIDO" } });
const PENDING = item({ id: "d2", matchId: "m2", numero: "9510", opponentName: "SETE", teamName: null, categoryLabel: "U13", demandeur: "Domicile", modifierHoraire: true, heureDemandee: "16:30" });
const OLD = item({ id: "d3", matchId: "m3", numero: "9533", opponentName: "BEZIERS", teamName: "SM1", matchDatetime: "2027-01-23T19:30:00Z", etat: "Acceptée", dateDepot: "01/12/2026", modifierHoraire: true, heureDemandee: "18:00" });
const KEPT = item({ ...OLD, id: "d4", dateDepot: "10/12/2026", heureDemandee: "20:30", adversaire: "BEZIERS BC", dateReponse: "12/12/2026", acceptation: "Oui" });
const REFUSED = item({ id: "d5", matchId: "m5", numero: "9560", opponentName: "MAUGUIO", teamName: "U11 M 1", etat: "Refusée", motifRefus: "Salle prise", modifierSalle: true, salleDemandee: "HALLE" });
const BARE = item({ id: "d6", matchId: "m6", numero: "9570", opponentName: "LATTES", etat: "Acceptée", demandeur: null, dateDepot: null });
const PAST = item({ id: "d7", matchId: "m7", numero: "9001", opponentName: "NIMES", etat: "Refusée", matchDatetime: "2026-10-10T13:00:00Z" });
const PAST_ASKED = item({ ...ASKED, id: "d8", matchId: "m8", numero: "9002", opponentName: "ALES", matchDatetime: "2026-10-11T13:00:00Z", scheduleConflict: null });
const ALL = [ASKED, PENDING, OLD, KEPT, REFUSED, BARE, PAST, PAST_ASKED];

const show = (list = ALL, props: Partial<Parameters<typeof DerogationsList>[0]> = {}) => render(<DerogationsList clubId="club-1" derogations={list} matchBasePath="/c/club-a/matchs" {...props} />);
const text = () => document.body.textContent ?? "";
const filter = (name: RegExp) => screen.getByRole("button", { name });
const numbers = () => ["9538", "9510", "9533", "9560", "9570", "9001", "9002"].filter((numero) => new RegExp(`Rencontre ${numero}`).test(text()));

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T09:25:00Z") });
  respond.mockResolvedValue({ outcome: "success", message: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Relevé du plan 20 : écrit et passé sur l'écran d'avant la refonte. Rien de ceci ne doit disparaître. */
describe("rien ne disparaît de la page", () => {
  it("filtre « À venir » et « Archives (matchs passés) », avec leurs nombres ; une demande à répondre n'est jamais archivée", () => {
    show();
    const period = screen.getByRole("group", { name: "Période" });
    expect(within(period).getAllByRole("button").map((b) => b.textContent)).toEqual(["À venir5", "Archives (matchs passés)2"]);
    expect(numbers()).toEqual(["9538", "9510", "9533", "9560", "9570", "9002"]);
    fireEvent.click(filter(/^Archives/));
    expect(numbers()).toEqual(["9001"]);
    fireEvent.click(filter(/^À venir/));
    expect(numbers()).toHaveLength(6);
  });

  it("filtres « Tous les matchs », « Conflits » et états FBI, avec leurs nombres", () => {
    show();
    const states = screen.getByRole("group", { name: "Filtrer par état" });
    expect(within(states).getAllByRole("button").map((b) => b.textContent)).toEqual(["Tous les matchs6", "Conflits1", "Acceptée2", "En Cours3", "Refusée1"]);
    fireEvent.click(filter(/^Conflits/));
    expect(numbers()).toEqual(["9538"]);
    fireEvent.click(filter(/^Refusée/));
    expect(numbers()).toEqual(["9560"]);
  });

  it("chaque match : rencontre, équipe (sinon catégorie), adversaire, horaire officiel avec l'année, lien vers le match", () => {
    show([ASKED, PENDING]);
    for (const part of ["Horaire officiel", "Rencontre 9538", "U15 F", "AGDE", "16 janvier 2027 à 15h00", "Rencontre 9510", "U13", "SETE"]) expect(text()).toContain(part);
    expect(new Set(screen.getAllByRole("link").map((l) => l.getAttribute("href")))).toEqual(new Set(["/c/club-a/matchs/m1", "/c/club-a/matchs/m2"]));
  });

  it("badges « Action requise », « À venir », « Match passé »", () => {
    show();
    expect(screen.getAllByText("Action requise").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("À venir").length).toBeGreaterThan(3);
    expect(screen.getByText("Match passé")).toBeTruthy();
  });

  it("la situation de chaque match", () => {
    show();
    for (const part of [/réponse de l'adversaire ou de l'organisme dirigeant attendue/, /Dérogation acceptée : le match se joue à l'horaire officiel/, /refusée.* : l'horaire n'a pas changé/, /Plus rien en attente/]) expect(text()).toMatch(part);
  });

  it("l'historique : état, horaire retenu, remplacée le, changement, dépôt, demandeur, motif", () => {
    show();
    for (const part of ["Historique : 2 dérogations", "Horaire retenu", "Remplacée le 10/12/2026", "Horaire → 20:30", "Horaire → 18:00", "Salle → HALLE", "Déposée le 20/12/2026 par AGDE BASKET", "« Gymnase occupé »", "Date de dépôt inconnue"]) expect(text()).toContain(part);
  });

  it("le conflit : équipe, rencontre, adversaire, date et créneau complet de 2 h", () => {
    show([ASKED]);
    for (const part of [/Conflit de créneau/, /dure 2h/, /SM1/, /1522/, /FRONTIGNAN/, /17\/01\/2027/, /10:30/, /12:30/]) expect(text()).toMatch(part);
  });

  it("les détails : état, demandeur, dépôt, changements, rencontre du, motif, dernière vérification ; ouverts si une réponse est attendue", () => {
    show([ASKED]);
    for (const part of ["Demandeur", "Visiteur (AGDE BASKET)", "Date de dépôt", "Changements demandés", "Date → 17/01/2027 · Horaire → 11:00", "Rencontre du", "16/01/2027", "Gymnase occupé", "Dernière vérification", "25/12/2026 10:00:00"]) expect(text()).toContain(part);
    expect(screen.getByText("Dernière vérification").closest("details")?.open).toBe(true);
  });

  it("la réponse de l'adversaire, et les informations que FBI n'a pas données", () => {
    show();
    for (const part of ["Réponse de l'adversaire", "BEZIERS BC", "12/12/2026", "Acceptation", "Motif de refus", "Salle prise", "Détail non récupéré sur FBI", "seules les informations du tableau des dérogations sont connues"]) expect(text()).toContain(part);
  });

  it("accepter et refuser : confirmation, avertissement, motif obligatoire", async () => {
    show([ASKED]);
    fireEvent.click(screen.getByRole("button", { name: "Refuser" }));
    expect(text()).toContain("ne pourra pas être annulée");
    const send = () => screen.getByRole("button", { name: "Confirmer le refus" }) as HTMLButtonElement;
    expect(send().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Motif de refus/), { target: { value: "Pas de gymnase" } });
    expect(respond).not.toHaveBeenCalled();
    fireEvent.click(send());
    expect(await screen.findByText("Dérogation refusée sur FBI.")).toBeTruthy();
    expect(respond).toHaveBeenCalledExactlyOnceWith("club-1", "d1", { decision: "refused", motifRefus: "Pas de gymnase" });
    expect(refresh).toHaveBeenCalled();
  });

  it("espace public : réponse par lien personnel, ou lecture seule", async () => {
    const send = vi.fn().mockResolvedValue({ outcome: "success", message: null });
    show([ASKED], { clubId: undefined, respond: send });
    fireEvent.click(screen.getByRole("button", { name: "Accepter" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmer l'acceptation" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("d1", { decision: "accepted", motifRefus: null }));
    cleanup();
    show([ASKED], { readOnly: true });
    expect(screen.queryByRole("button", { name: "Accepter" })).toBeNull();
  });

  it("listes vides", () => {
    show([]);
    expect(text()).toContain("Aucune dérogation connue");
    cleanup();
    show([ASKED]);
    fireEvent.click(filter(/^Archives/));
    expect(text()).toContain("Aucun match passé pour ce filtre");
  });
});

describe("nouveautés du plan 20", () => {
  const RESPONSE = { decision: "accepted", state: "waiting", answeredAt: "2026-12-25T09:13:00Z", message: null } as const;
  const buttons = () => ["Accepter", "Refuser"].map((name) => (screen.getByRole("button", { name }) as HTMLButtonElement).disabled);

  it("trois groupes, dans l'ordre de ce qui demande une action", () => {
    show();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["À répondre2", "En attente d'une réponse1", "Terminées3"]);
  });

  it("à répondre : horaire et salle demandés, conflit visible sans rien ouvrir, équipe qui reçoit en premier", () => {
    show([ASKED]);
    expect(text()).toContain("Dimanche 17 janvier 2027 à 11h00");
    expect(text()).toContain("Même salle");
    expect(screen.getByText(/est déjà prévu/).closest("details")).toBeNull();
    expect(screen.getByRole("link", { name: "U15 F – AGDE" })).toBeTruthy();
    cleanup();
    show([{ ...ASKED, isHome: false }]);
    expect(screen.getByRole("link", { name: "AGDE – U15 F" })).toBeTruthy();
  });

  it("FBI répond directement : aucun suivi, boutons actifs", () => {
    show([ASKED]);
    expect(buttons()).toEqual([false, false]);
    expect(text()).not.toMatch(/en attente|non envoyé/);
  });

  it.each([
    ["waiting", "envoi à FBI en attente", true],
    ["sent", "bien envoyé à FBI", true],
    ["failed", "non envoyé, réponse à redonner", false],
    ["uncertain", "résultat incertain", false],
  ] as const)("réponse « %s » : les boutons restent affichés", (state, label, locked) => {
    show([{ ...ASKED, response: { ...RESPONSE, state, message: "La raison." } }]);
    expect(text()).toContain(`Acceptation du 25 décembre à 10:13 : ${label}`);
    expect(text().includes("La raison.")).toBe(!locked);
    expect(buttons()).toEqual([locked, locked]);
  });

  it("réponse mise en file : la liste est rechargée, y compris dans l'espace public", async () => {
    const onChanged = vi.fn();
    const send = vi.fn().mockResolvedValue({ outcome: "unknown", message: "Demande enregistrée." });
    show([ASKED], { clubId: undefined, respond: send, onChanged });
    fireEvent.click(screen.getByRole("button", { name: "Accepter" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmer l'acceptation" }));
    expect(await screen.findByText("Demande enregistrée.")).toBeTruthy();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });
});
