// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiUnreachableError } from "@/lib/api/errors";
import type { DerogationListItemDto } from "@/lib/api/derogations";

const { respond, refresh } = vi.hoisted(() => ({ respond: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/suivi", { refresh }));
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
const NUMBERS = ["9538", "9510", "9533", "9560", "9570", "9001", "9002"];
const numbers = () => NUMBERS.filter((numero) => new RegExp(`Rencontre ${numero}`).test(text()));
const view = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
/** Ouvre le filtre, le lit, puis choisit. */
const options = () => {
  fireEvent.click(screen.getByRole("button", { name: /^Filtrer/ }));
  return within(screen.getByRole("radiogroup", { name: "État" }));
};
/** Au doigt ou à la souris (`detail`) : le panneau se referme. */
const pick = (radio: HTMLElement) => fireEvent.click(radio, { detail: 1 });
const choose = (name: RegExp) => pick(options().getByRole("radio", { name }));
const accept = () => fireEvent.click(screen.getByRole("button", { name: /^Accepter la dérogation/ }));

beforeEach(() => {
  vi.resetAllMocks();
  window.matchMedia = ((query: string) => ({ matches: true, media: query })) as never;
  window.history.replaceState(null, "", "/suivi?equipe=u13");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T09:25:00Z") });
  respond.mockResolvedValue({ outcome: "success", message: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Relevé du plan 20, tenu à jour par le plan 38 : rien de ceci ne doit disparaître. */
describe("rien ne disparaît de la page", () => {
  it("« En cours » et « Archives » : un match passé est archivé, sauf s'il attend encore une réponse", () => {
    show();
    expect(numbers()).toEqual(["9538", "9510", "9533", "9560", "9570", "9002"]);
    view("Archives");
    expect(numbers()).toEqual(["9001"]);
    expect(window.location.search).toBe("?equipe=u13&fbi=archives");
    view("En cours");
    expect(numbers()).toHaveLength(6);
    expect(window.location.search).toBe("?equipe=u13");
  });

  it("un seul filtre : toutes, conflits et états FBI présents, avec leurs nombres justes", () => {
    show();
    const list = options();
    expect(list.getAllByRole("radio").map((r) => r.closest("label")!.textContent)).toEqual(["Toutes6", "Conflits1", "Acceptée2", "En Cours3", "Refusée1"]);
    pick(list.getByRole("radio", { name: /^Conflits/ }));
    expect(numbers()).toEqual(["9538"]);
    expect(screen.getByRole("link", { name: "Enlever les filtres" }).getAttribute("href")).toBe("/suivi?equipe=u13");
    choose(/^Refusée/);
    expect(numbers()).toEqual(["9560"]);
    // Les archives ont leurs propres états : le filtre repart de zéro.
    view("Archives");
    expect(options().getAllByRole("radio").map((r) => r.closest("label")!.textContent)).toEqual(["Toutes1", "Conflits0", "Refusée1"]);
  });

  it("chaque match : rencontre, équipe (sinon catégorie), adversaire, horaire officiel, lien vers le match", () => {
    show([ASKED, PENDING]);
    for (const part of ["Rencontre 9538", "U15 F contre Agde", "Samedi 16 janvier, 15:00", "Rencontre 9510", "U13 contre Sete"]) expect(text()).toContain(part);
    expect(new Set(screen.getAllByRole("link").map((l) => l.getAttribute("href")))).toEqual(new Set(["/c/club-a/matchs/m1", "/c/club-a/matchs/m2"]));
    cleanup();
    show([{ ...ASKED, isHome: false }]);
    expect(text()).toContain("U15 F à Agde");
  });

  it("la situation de chaque match", () => {
    show();
    for (const part of [/Réponse de l'adversaire ou de la FFBB attendue/, /Acceptée : le match se joue à l'horaire officiel/, /Refusée : l'horaire n'a pas changé/, /Plus rien en attente/]) expect(text()).toMatch(part);
  });

  it("l'historique : état, horaire retenu, remplacée le, changement, dépôt, demandeur, motif", () => {
    show();
    for (const part of ["Historique : 2 dérogations", "Horaire retenu", "Remplacée le 10/12/2026", "Horaire → 20:30", "Horaire → 18:00", "Salle → HALLE", "Déposée le dimanche 20 décembre par Agde Basket", "« Gymnase occupé »", "Date de dépôt inconnue"]) expect(text().replaceAll("\u00a0", " ")).toContain(part);
  });

  it("le conflit : équipe, rencontre, adversaire, date et créneau complet de 2 h, sans rien ouvrir", () => {
    show([ASKED]);
    const conflict = screen.getByText(/Un match est déjà prévu/);
    for (const part of ["SM1", "1522", "Frontignan", "dimanche 17 janvier", "10:30 à 12:30"]) expect(conflict.textContent).toContain(part);
    expect(conflict.closest("details")).toBeNull();
  });

  it("les détails, repliés : état, demandeur, dépôt, changements, rencontre du, motif, dernière vérification", () => {
    show([ASKED]);
    for (const part of ["Demandeur", "Visiteur (AGDE BASKET)", "Date de dépôt", "Changements demandés", "Date → 17/01/2027, Horaire → 11:00", "Rencontre du", "16/01/2027", "Gymnase occupé", "Dernière vérification", "25 décembre"]) expect(text()).toContain(part);
    expect(screen.getByText("Dernière vérification").closest("details")?.open).toBe(false);
  });

  it("la réponse de l'adversaire, et les informations que FBI n'a pas données", () => {
    show();
    for (const part of ["Réponse de l'adversaire", "BEZIERS BC", "12/12/2026", "Acceptation", "Motif de refus", "Salle prise", "Détail non récupéré sur FBI", "seules les informations du tableau des dérogations sont connues"]) expect(text()).toContain(part);
  });

  it("vide : dit pourquoi, et un filtre sans résultat se retire", () => {
    show([]);
    expect(text()).toContain("Aucune dérogation connue");
    cleanup();
    show([PENDING]);
    view("Archives");
    expect(text()).toContain("Aucune dérogation archivée");
    view("En cours");
    choose(/^Conflits/);
    expect(text()).toContain("Aucun conflit de créneau");
    fireEvent.click(screen.getByRole("button", { name: "Tout afficher" }));
    expect(numbers()).toEqual(["9510"]);
  });
});

describe("répondre", () => {
  const RESPONSE = { decision: "accepted", state: "waiting", answeredAt: "2026-12-25T09:13:00Z", message: null } as const;
  const buttons = () => [/^Accepter la/, /^Refuser la/].map((name) => (screen.getByRole("button", { name }) as HTMLButtonElement).disabled);

  it("trois groupes, dans l'ordre de ce qui demande une action ; on tutoie dans l'espace licencié", () => {
    show();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["On attend votre réponse", "En attente de l'adversaire ou de la FFBB", "Terminées"]);
    cleanup();
    show(ALL, { informal: true });
    expect(screen.getByRole("heading", { name: "On attend ta réponse" })).toBeTruthy();
  });

  it("accepter : la question redit le match, le nouvel horaire et le conflit ; rien ne part sans elle", async () => {
    show([ASKED]);
    expect(text()).toContain("Dimanche 17 janvier, 11:00");
    expect(text()).toContain("Même salle");
    accept();
    const dialog = within(screen.getByRole("alertdialog"));
    for (const part of [/U15 F contre Agde se jouera dimanche 17 janvier, 11:00/, /ne pourra pas être annulée/, /Un match est déjà prévu/]) expect(dialog.getByText(part)).toBeTruthy();
    fireEvent.click(dialog.getAllByRole("button", { name: "Annuler" }).at(-1)!);
    expect(respond).not.toHaveBeenCalled();
    accept();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    expect(await screen.findByText("Dérogation acceptée sur FBI.")).toBeTruthy();
    expect(respond).toHaveBeenCalledExactlyOnceWith("club-1", "d1", { decision: "accepted", motifRefus: null });
    expect(buttons()).toEqual([true, true]);
    expect(refresh).toHaveBeenCalled();
  });

  it("refuser : motif obligatoire", async () => {
    show([ASKED]);
    fireEvent.click(screen.getByRole("button", { name: /^Refuser la dérogation/ }));
    const send = () => screen.getByRole("button", { name: "Refuser et envoyer à la FFBB" }) as HTMLButtonElement;
    expect(text()).toContain("ne pourra pas être annulée");
    expect(send().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Motif du refus/), { target: { value: " Pas de gymnase " } });
    fireEvent.click(send());
    expect(await screen.findByText("Dérogation refusée sur FBI.")).toBeTruthy();
    expect(respond).toHaveBeenCalledExactlyOnceWith("club-1", "d1", { decision: "refused", motifRefus: "Pas de gymnase" });
  });

  it("FBI refuse l'envoi : l'erreur se lit dans la question, et on peut réessayer", async () => {
    respond.mockResolvedValueOnce({ outcome: "error", message: "FBI a rejeté." });
    show([ASKED]);
    accept();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    expect(await within(screen.getByRole("alertdialog")).findByText("FBI a rejeté.")).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    expect(await screen.findByText("Dérogation acceptée sur FBI.")).toBeTruthy();
  });

  it("la question redit tout ce qu'on accepte : inversion avec l'horaire, ou salle seule", () => {
    show([{ ...ASKED, scheduleConflict: null, inverserRencontre: true }]);
    accept();
    expect(screen.getByRole("alertdialog").textContent).toContain("U15 F contre Agde se jouera dimanche 17 janvier, 11:00. Même salle. Inversion de la rencontre.");
    cleanup();
    show([item({ actionRequired: true, modifierSalle: true, salleDemandee: "HALLE" })]);
    accept();
    expect(screen.getByRole("alertdialog").textContent).toContain("U15 F contre Agde. Salle → HALLE.");
  });

  it("réponse perdue (réseau, panne) : peut-être partie, donc pas de second envoi", async () => {
    respond.mockRejectedValue(new ApiUnreachableError(new Error("coupé")));
    show([ASKED]);
    accept();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    expect(await screen.findByText(/Résultat incertain/)).toBeTruthy();
    expect(buttons()).toEqual([true, true]);
    expect(refresh).toHaveBeenCalled();
  });

  it("réponse en route : rangée « En attente », et plus comptée parmi ce qui attend le club", () => {
    show([ASKED, { ...PENDING, actionRequired: true, response: { ...RESPONSE, state: "sent" } }]);
    expect(screen.getByRole("region", { name: "On attend votre réponse" }).textContent).toContain("9538");
    expect(screen.getByRole("region", { name: /^En attente/ }).textContent).toContain("9510");
  });

  it("ligne fermée : l'état de la demande qui compte, ce qu'elle demande, et le conflit", () => {
    const line = (list: DerogationListItemDto[]) => {
      cleanup();
      show(list);
      return document.querySelector("summary")!.textContent;
    };
    expect(line([KEPT, { ...OLD, etat: "Refusée", dateDepot: "20/12/2026" }].map((d) => ({ ...d, heureDemandee: "20:30" })))).toContain("Acceptée");
    const waiting = line([{ ...PENDING, modifierHoraire: null, heureDemandee: null, modifierSalle: true, salleDemandee: "HALLE", scheduleConflict: ASKED.scheduleConflict }, { ...PENDING, id: "x", etat: "Refusée", dateDepot: null }]);
    for (const part of ["En Cours", "Salle → HALLE", "Un match est déjà prévu"]) expect(waiting).toContain(part);
  });

  it("filtre au clavier : une flèche parcourt sans fermer, Entrée ferme", () => {
    show();
    const radio = options().getByRole("radio", { name: /^Conflits/ });
    fireEvent.click(radio);
    expect(screen.getByRole("radiogroup", { name: "État" })).toBeTruthy();
    fireEvent.keyDown(radio, { key: "Enter" });
    expect(screen.queryByRole("radiogroup", { name: "État" })).toBeNull();
  });

  it("espace public : réponse par lien personnel, ou lecture seule", async () => {
    const send = vi.fn().mockResolvedValue({ outcome: "success", message: null });
    show([ASKED], { clubId: undefined, respond: send });
    accept();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("d1", { decision: "accepted", motifRefus: null }));
    cleanup();
    show([ASKED], { readOnly: true });
    expect(screen.queryByRole("button", { name: /^Accepter/ })).toBeNull();
  });

  it("FBI répond directement : aucun suivi, boutons actifs", () => {
    show([ASKED]);
    expect(buttons()).toEqual([false, false]);
    expect(text()).not.toMatch(/envoi à FBI|non envoyé/);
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

  it("réponse mise en file : la liste est rechargée, et on ne peut pas l'envoyer deux fois", async () => {
    const onChanged = vi.fn();
    const send = vi.fn().mockResolvedValue({ outcome: "unknown", message: "Demande enregistrée." });
    show([ASKED], { clubId: undefined, respond: send, onChanged });
    accept();
    fireEvent.click(screen.getByRole("button", { name: "Accepter et envoyer à la FFBB" }));
    expect(await screen.findByText("Demande enregistrée.")).toBeTruthy();
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(buttons()).toEqual([true, true]);
  });
});
