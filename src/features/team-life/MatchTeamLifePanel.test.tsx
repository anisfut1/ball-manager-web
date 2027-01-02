// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { MatchTeamLifeDto } from "@/lib/api/teamLife";
import { convocation, matchData, NO_REMINDER, sentConvocation } from "./match-prep.fixture";
import { MatchTeamLifePanel } from "./MatchTeamLifePanel";
import type { TeamLifeClient } from "./team-life-client";

beforeEach(() => window.history.replaceState(null, "", "/public/demo/matchs/m1"));
afterEach(cleanup);

const show = (data: MatchTeamLifeDto, over: Partial<TeamLifeClient> = {}, tablesHref?: string) => {
  const client = { match: vi.fn().mockResolvedValue(data), openAvailability: vi.fn().mockResolvedValue(matchData()), remind: vi.fn().mockResolvedValue(data), ...over } as unknown as TeamLifeClient;
  const onHidden = vi.fn();
  render(<MatchTeamLifePanel client={client} matchId="m1" timezone="Europe/Paris" matchHref="/public/demo/matchs/m1" tablesHref={tablesHref} onHidden={onHidden} />);
  return { client, onHidden };
};
const ready = () => screen.findByRole("heading", { name: "Préparer le match" });
const step = (name: string) => within(screen.getByRole("heading", { level: 3, name }).closest("li")!);
/** Les actions en noir de la page. */
const black = () => [...document.querySelectorAll("button, a")].filter((b) => b.className.split(" ").includes("bg-foreground")).map((b) => b.textContent);
const text = (el: Element = document.body) => (el.textContent ?? "").replace(/\s+/g, " ");
const assignee = { licencie: { id: "lina", firstName: "Lina", lastName: "Exemple", photoUrl: null }, label: "Famille de Lina", seasonCount: 2, seenAt: "2027-01-06T10:00:00.000Z" };

describe("Préparer le match : une seule action en noir, celle à faire", () => {
  it.each<[string, MatchTeamLifeDto, string[]]>([
    ["rien n'est demandé", matchData({ availability: { ...matchData().availability, openedAt: null } }), ["Demander les disponibilités"]],
    ["disponibilités demandées", matchData(), ["Préparer la convocation"]],
    ["brouillon", matchData({ convocation: convocation() }), ["Continuer la convocation"]],
    ["envoyée, une réponse manque", matchData({ convocation: sentConvocation() }), ["Relancer"]],
    ["tout le monde a répondu", matchData({ convocation: sentConvocation({ counts: { convoked: 3, confirmed: 3, declined: 0, pending: 0 }, recipients: [] }) }), ["Choisir une famille"]],
    ["le match a changé", matchData({ convocation: sentConvocation({ matchChanges: ["DATE"] }) }), ["Mettre à jour la convocation"]],
    ["modifications pas envoyées", matchData({ convocation: sentConvocation({ hasUnsentChanges: true }) }), ["Vérifier et envoyer"]],
    ["relance bloquée : l'étape suivante", matchData({ convocation: sentConvocation({ reminders: { ...NO_REMINDER, used: 3 } }) }), ["Choisir une famille"]],
    ["seniors", matchData({ convocation: sentConvocation({ counts: { convoked: 1, confirmed: 1, declined: 0, pending: 0 }, recipients: [] }) }, { team: { id: "s", name: "SM1" } }), ["Choisir un joueur"]],
    ["match passé", matchData({ matchClosed: true, convocation: sentConvocation({ matchChanges: ["STATUS"] }) }), []],
  ])("%s", async (_label, data, expected) => {
    show(data);
    await ready();
    expect(black()).toEqual(expected);
  });
});

describe("Rien ne disparaît", () => {
  it("la table de marque du match, à domicile seulement (plan 42)", async () => {
    show(matchData(), {}, "/public/demo/tables?match=m1");
    await ready();
    expect(screen.getByRole("link", { name: /^Table de marque/ }).getAttribute("href")).toBe("/public/demo/tables?match=m1");
    cleanup();
    show(matchData({}, { isHome: false }), {}, "/public/demo/tables?match=m1");
    await ready();
    expect(screen.queryByRole("link", { name: /^Table de marque/ })).toBeNull();
  });

  it("disponibilités : chiffres, noms par réponse, relance", async () => {
    show(matchData());
    await ready();
    const s = step("Disponibilités");
    expect(s.getByText("1 disponible, 1 indisponible, 1 incertain, 1 sans réponse")).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: "Voir les réponses" }));
    expect(text(document.querySelector("dl")!)).toBe("Sans réponseTom ExempleIndisponiblesEmma ExempleIncertainsNoa ExempleDisponiblesLina Exemple");
    fireEvent.click(s.getByRole("button", { name: "Relancer" }));
    expect(screen.getByRole("dialog", { name: "Relancer 1 famille" })).toBeTruthy();
    expect(screen.getByText("Tom n'a pas encore donné ses disponibilités")).toBeTruthy();
  });

  it("convocation envoyée : chiffres, numéro de mise à jour, en attente d'abord, relance, modifier", async () => {
    const { client } = show(matchData({ convocation: sentConvocation({ revision: 3 }) }));
    await ready();
    const s = step("Convocation");
    expect(s.getByText("Envoyée, mise à jour n° 2")).toBeTruthy();
    for (const [word, n] of [["convoqués", 3], ["confirmé", 1], ["refus", 1], ["en attente", 1]] as const) expect(s.getByText(word).nextElementSibling?.textContent).toBe(String(n));
    expect(within(s.getByRole("list", { name: "Joueurs convoqués" })).getAllByRole("listitem").map((l) => text(l))).toEqual([expect.stringMatching(/Noa Exemple.*En attente/), expect.stringMatching(/Emma Exemple.*Refus/), expect.stringMatching(/Lina Exemple.*Confirmé·e/)]);
    expect(s.getByRole("link", { name: "Modifier la convocation" }).getAttribute("href")).toBe("/public/demo/matchs/m1/convocation");
    // Convocation partie : plus de relance pour les disponibilités.
    expect(step("Disponibilités").queryByRole("button", { name: "Relancer" })).toBeNull();
    fireEvent.click(s.getByRole("button", { name: "Relancer" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la relance" }));
    await waitFor(() => expect(client.remind).toHaveBeenCalledWith("m1", undefined));
    expect(await screen.findByText(/^Relance envoyée/)).toBeTruthy();
  });

  it("le match a changé : ce qui a changé, et la version que voient les familles", async () => {
    const matchSnapshot = { startsAt: "2027-01-09T12:30:00.000Z", isHome: true, opponent: "Étoile du Port", venueName: "HALLE DES SPORTS", venueAddress: null, teamName: "U13 F" };
    const sent = { meetingAt: "2027-01-09T11:30:00.000Z", meetingPoint: "Devant la salle", coachMessage: "Pensez à la gourde", matchSnapshot };
    show(matchData({ convocation: sentConvocation({ matchChanges: ["DATE", "VENUE"], sent }) }));
    await ready();
    expect(text()).toContain("Le match a changé");
    expect(text()).toContain("15:00 au lieu de 13:30, Gymnase municipal au lieu de Halle des Sports. Les familles ont encore l'ancienne version.");
    // Le rendez-vous et le message que les familles ont reçus.
    expect(text()).toContain("Rendez-vous à 12:30, Devant la salle«\u00a0Pensez à la gourde\u00a0»".replace(/\u00a0/g, " "));
    cleanup();
    show(matchData({ convocation: sentConvocation({ matchChanges: ["DATE"], sent: { ...sent, matchSnapshot: { ...matchSnapshot, startsAt: "2027-01-02T14:00:00.000Z" } } }) }, { team: { id: "s", name: "SM" } }));
    await ready();
    expect(text()).toContain("Le match a changé de date");
    expect(text()).toContain("Samedi 9 janvier à 15:00 au lieu de samedi 2 janvier à 15:00. Les joueurs ont encore l'ancienne version.");
  });

  it.each([["played", false], ["forfeit", false], ["cancelled", true]])("statut %s : « annulé ou reporté » seulement si c'est vrai", async (status, said) => {
    show(matchData({ matchClosed: true, convocation: sentConvocation({ matchChanges: ["STATUS"] }) }, { status }));
    await ready();
    expect(text().includes("Le match n'est plus prévu")).toBe(said);
  });

  it("« Mettre à jour » ouvre le rendez-vous, « Vérifier et envoyer » l'aperçu", async () => {
    show(matchData({ convocation: sentConvocation({ matchChanges: ["VENUE"] }) }));
    await ready();
    expect(screen.getByRole("link", { name: "Mettre à jour la convocation" }).getAttribute("href")).toBe("/public/demo/matchs/m1/convocation?etape=2");
    cleanup();
    show(matchData({ convocation: sentConvocation({ hasUnsentChanges: true }) }));
    await ready();
    expect(screen.getByRole("link", { name: "Vérifier et envoyer" }).getAttribute("href")).toBe("/public/demo/matchs/m1/convocation?etape=3");
  });

  it("plus de huit convoqués : les six premiers, puis tous", async () => {
    const recipients = Array.from({ length: 10 }, (_, i) => ({ licencie: { id: `p${i}`, firstName: `Joueur${i}`, lastName: "Exemple", photoUrl: null }, response: "CONFIRMED" as const, respondedAt: null }));
    show(matchData({ convocation: sentConvocation({ recipients }) }));
    await ready();
    const list = within(screen.getByRole("list", { name: "Joueurs convoqués" }));
    expect(list.getAllByRole("listitem")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Voir les 10 convoqués" }));
    expect(list.getAllByRole("listitem")).toHaveLength(10);
  });

  it("maillots : qui, combien de fois, vu ; match passé : visible, plus modifiable", async () => {
    show(matchData({ laundry: { assignee } }));
    await ready();
    expect(text()).toContain("Famille de Lina2e lavage cette saison, a vu l'information");
    expect(step("Maillots").getByRole("button", { name: "Changer" })).toBeTruthy();
    cleanup();
    show(matchData({ laundry: { assignee }, matchClosed: true }));
    await ready();
    expect(text()).toContain("Famille de Lina");
    expect(screen.queryByRole("button", { name: /Changer|Relancer|Demander/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /convocation/ })).toBeNull();
  });
});

describe("Accès, pannes et retour de la convocation", () => {
  it("pas coach : rien, et on le signale ; panne : expliquée, réessayer", async () => {
    const { onHidden } = show(matchData(), { match: vi.fn().mockRejectedValue(new ApiError(403, "X", "Réservé.")) });
    await waitFor(() => expect(onHidden).toHaveBeenCalled());
    expect(document.body.textContent).toBe("");
    cleanup();
    show(matchData(), { match: vi.fn().mockRejectedValueOnce(new Error("Service en panne.")).mockResolvedValue(matchData()) });
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    await ready();
  });

  it("demande refusée : écrite dans l'étape, le bouton reste", async () => {
    show(matchData({ availability: { ...matchData().availability, openedAt: null } }), { openAvailability: vi.fn().mockRejectedValue(new Error("Service en panne.")) });
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Demander les disponibilités" }));
    expect(await step("Disponibilités").findByText("Service en panne.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Demander les disponibilités" })).toBeTruthy();
  });

  it("brouillon perdu en quittant la convocation : dit ici", async () => {
    window.history.replaceState(null, "", "/public/demo/matchs/m1?envoi=perdu#vie-equipe");
    show(matchData());
    expect((await screen.findByRole("alert")).textContent).toMatch(/brouillon n'a pas pu être enregistré/);
  });

  it("après l'envoi : c'est dit une fois, et l'adresse redevient propre", async () => {
    window.history.replaceState(null, "", "/public/demo/matchs/m1?envoi=convocation#vie-equipe");
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    show(matchData({ convocation: sentConvocation() }));
    expect(await screen.findByText(/^Convocation envoyée/)).toBeTruthy();
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#vie-equipe");
    expect(scroll).toHaveBeenCalled();
  });
});
