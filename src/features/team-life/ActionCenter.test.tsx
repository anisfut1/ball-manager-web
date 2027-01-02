// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActionCenter, useActionCenter } from "./ActionCenter";

/** La fiche d'un match, avec les liens de l'appareil. */
function MatchPage({ matchId = "m1" }: { matchId?: string }) {
  const state = useActionCenter("sete", "lien-lina");
  return <ActionCenter clubSlug="sete" timezone="Europe/Paris" {...state} matchId={matchId} />;
}

const actionCenter = vi.fn();
const respond = vi.fn();
const respondAvailability = vi.fn();
const respondConvocation = vi.fn();
const markLaundrySeen = vi.fn();
vi.mock("@/lib/api/teamLife", () => ({
  publicTeamLife: {
    actionCenter: (...a: unknown[]) => actionCenter(...a),
    respond: (...a: unknown[]) => respond(...a),
    respondAvailability: (...a: unknown[]) => respondAvailability(...a),
    respondConvocation: (...a: unknown[]) => respondConvocation(...a),
    markLaundrySeen: (...a: unknown[]) => markLaundrySeen(...a),
  },
}));

const DTO = {
  people: [
    { tokenIndex: 0, licencieId: "lina", firstName: "Lina", lastName: "M", team: { id: "u15", name: "U15 (F)" }, coachTeams: [] },
    { tokenIndex: 1, licencieId: "tom", firstName: "Tom", lastName: "M", team: { id: "u11", name: "U11 (M)" }, coachTeams: [] },
  ],
  canAddRelative: true,
  invalidTokenIndexes: [],
  actions: [] as unknown[],
  upcoming: [],
};

beforeEach(() => {
  window.localStorage.clear();
  actionCenter.mockReset().mockResolvedValue(DTO);
  respond.mockReset();
  // Deux enfants sur ce téléphone : Lina (lien actif) et Tom.
  // (ancien stockage, seul lu désormais : plus aucune écriture de jeton dans le localStorage)
  window.localStorage.setItem("scsb:public-tokens:sete", JSON.stringify(["lien-lina", "lien-tom"]));
  window.localStorage.setItem("scsb:public-token:sete", "lien-lina");
});
afterEach(cleanup);

const MATCH = { id: "m1", team: { id: "u11", name: "U11 (M)" }, startsAt: "2099-10-17T14:00:00.000Z", isHome: false, opponent: "Agde", venueName: "Gymnase Agde Basket", venueAddress: "12 rue du Sport, Agde", status: "scheduled" };

describe("Page d'un match : ce que la famille a à faire", () => {
  it("disponibilité de Tom avec SON lien ; convocation de Lina : rendez-vous, lieu du match, confirmation en un clic", async () => {
    respondAvailability.mockResolvedValue({});
    respondConvocation.mockResolvedValue({});
    actionCenter.mockResolvedValue({
      ...DTO,
      actions: [
        { type: "MATCH_AVAILABILITY", licencieId: "tom", firstName: "Tom", match: MATCH, currentResponse: null },
        {
          type: "CONVOCATION_RESPONSE",
          licencieId: "lina",
          firstName: "Lina",
          match: { ...MATCH, team: { id: "u15", name: "U15 (F)" } },
          convocation: {
            revision: 1,
            meetingAt: "2099-10-17T12:15:00.000Z",
            meetingPoint: "Parking Maurice Clavel",
            coachMessage: "Tenue complète.",
            matchSnapshot: { startsAt: MATCH.startsAt, isHome: false, opponent: "Agde", venueName: "Gymnase Agde Basket", venueAddress: "12 rue du Sport, Agde", teamName: "U15 (F)" },
            message: "Bonjour,\n\nConvocation pour Lina avec les U15 (F).",
          },
          currentResponse: "PENDING",
          matchClosed: false,
        },
      ],
    });
    render(<MatchPage />);
    expect(await screen.findByText("Tom est disponible pour ce match ?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Disponible$/ }));
    await waitFor(() => expect(respondAvailability).toHaveBeenCalledWith("sete", "lien-tom", "m1", "AVAILABLE"));

    expect(screen.getByText("Rendez-vous 14:15, Parking Maurice Clavel")).toBeTruthy();
    expect(screen.getByText("Match : Gymnase Agde Basket, 12 rue du Sport, Agde")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ne pourra pas venir" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Je confirme/ }));
    await waitFor(() => expect(respondConvocation).toHaveBeenCalledWith("sete", "lien-lina", "m1", "CONFIRMED"));
  });

  it("match annulé : la convocation reste visible, sans bouton de confirmation", async () => {
    actionCenter.mockResolvedValue({
      ...DTO,
      actions: [
        {
          type: "CONVOCATION_RESPONSE",
          licencieId: "lina",
          firstName: "Lina",
          match: { ...MATCH, status: "cancelled" },
          convocation: { revision: 1, meetingAt: null, meetingPoint: "Parking", coachMessage: null, matchSnapshot: { startsAt: MATCH.startsAt, isHome: false, opponent: "Agde", venueName: "G", venueAddress: null, teamName: "U15 (F)" }, message: "Bonjour," },
          currentResponse: "PENDING",
          matchClosed: true,
        },
      ],
    });
    render(<MatchPage />);
    expect(await screen.findByText("Match annulé ou indisponible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Je confirme/ })).toBeNull();
  });
});

describe("Maillots", () => {
  it("la famille désignée voit ses maillots à laver ; « J'ai vu » avec SON lien → « C'est noté »", async () => {
    markLaundrySeen.mockResolvedValue({});
    actionCenter.mockResolvedValue({ ...DTO, actions: [{ type: "LAUNDRY_DUTY", licencieId: "tom", firstName: "Tom", match: MATCH, seenAt: null }] });
    render(<MatchPage />);
    expect(await screen.findByText("Tom, lavage après le match")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /J'ai vu/ }));
    await waitFor(() => expect(markLaundrySeen).toHaveBeenCalledWith("sete", "lien-tom", "m1"));
    expect(await screen.findByText("C'est noté")).toBeTruthy();
  });
});

describe("Page d'un match (lien de convocation, app iOS)", () => {
  it("seulement ce que la famille a à faire pour CE match ; rien pour un autre match", async () => {
    actionCenter.mockResolvedValue({
      ...DTO,
      actions: [
        { type: "MATCH_AVAILABILITY", licencieId: "tom", firstName: "Tom", match: MATCH, currentResponse: null },
        { type: "MATCH_AVAILABILITY", licencieId: "tom", firstName: "Tom", match: { ...MATCH, id: "m2" }, currentResponse: null },
      ],
    });
    render(<MatchPage matchId="m1" />);
    expect(await screen.findByText("Pour ce match")).toBeTruthy();
    expect(screen.getAllByText("Tom est disponible pour ce match ?")).toHaveLength(1);
    cleanup();
    actionCenter.mockResolvedValue({ ...DTO, actions: [] });
    const { container } = render(<MatchPage matchId="m1" />);
    await waitFor(() => expect(actionCenter).toHaveBeenCalled());
    expect(container.querySelector("#convocation")).toBeNull();
  });

  it("réponse refusée : l'ancienne revient, le message reste ; en panne, la fiche se lit sans ce bloc", async () => {
    respondAvailability.mockRejectedValue(new Error("réseau"));
    actionCenter.mockResolvedValue({ ...DTO, actions: [{ type: "MATCH_AVAILABILITY", licencieId: "tom", firstName: "Tom", match: MATCH, currentResponse: null }] });
    render(<MatchPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Indisponible" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Réponse non enregistrée");
    expect(screen.getByRole("button", { name: "Indisponible" }).getAttribute("aria-pressed")).toBe("false");
    cleanup();
    actionCenter.mockRejectedValue(new Error("réseau"));
    const { container } = render(<MatchPage />);
    await waitFor(() => expect(container.innerHTML).toBe(""));
  });
});
