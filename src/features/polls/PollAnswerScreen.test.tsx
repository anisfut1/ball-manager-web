// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PollPublicDetailDto } from "@/lib/api/polls";
import { PollAnswerScreen, type PollAnswerClient } from "./PollAnswerScreen";

afterEach(cleanup);

const O1 = "00000000-0000-4000-8000-000000000001";
const O2 = "00000000-0000-4000-8000-000000000002";
const answered = (optionIds: string[] | null, textAnswer: string | null = null) => ({ optionIds, textAnswer, updatedAt: "2099-01-01T10:00:00.000Z" });
const person = (id: string, firstName: string, currentResponse: ReturnType<typeof answered> | null = null) => ({ licencieId: id, firstName, currentResponse, reminded: false, reminderMessage: null });

function detail(over: Partial<PollPublicDetailDto> & { answerType?: "single" | "multiple" | "text"; scope?: "club" | "team" } = {}): PollPublicDetailDto {
  const { answerType = "single", scope = "club", ...rest } = over;
  return {
    poll: { id: "p1", scope, title: null, question: "Quel jour pour le repas ?", details: "À la salle des fêtes", answerType, options: answerType === "text" ? [] : [{ id: O1, label: "Vendredi" }, { id: O2, label: "Samedi" }], closesAt: "2099-12-20T19:00:00.000Z", teamName: scope === "team" ? "U15 (F)" : null },
    people: [person("lina", "Lina")],
    open: true,
    results: null,
    resultsVisibility: "staff",
    ...rest,
  };
}
const clientOf = (next?: PollPublicDetailDto): PollAnswerClient => ({ respond: vi.fn().mockResolvedValue(next ?? detail()) });
const view = (d: PollPublicDetailDto, client = clientOf()) => {
  render(<PollAnswerScreen initial={d} client={client} timezone="Europe/Paris" />);
  return client;
};

describe("en-tête et mentions", () => {
  it("badge, échéance au fuseau du club, question en titre, précisions et mentions", () => {
    view(detail());
    expect(screen.getByText("Sondage du club")).toBeTruthy();
    expect(screen.getByText(/Jusqu'au .* 20 déc\. à 20:00/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Quel jour pour le repas ?" })).toBeTruthy();
    expect(screen.getByText("À la salle des fêtes")).toBeTruthy();
    expect(screen.getByText("Tu peux changer ta réponse jusqu'à la clôture.")).toBeTruthy();
    expect(screen.getByText("Seuls les responsables du club voient les réponses.")).toBeTruthy();
  });

  it("titre en en-tête, question en dessous ; sans titre, la question seule", () => {
    const d = detail();
    view({ ...d, poll: { ...d.poll, title: "Repas de Noël" } });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Repas de Noël");
    expect(screen.getByText("Quel jour pour le repas ?")).toBeTruthy();
    cleanup();
    view(detail());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Quel jour pour le repas ?");
    expect(screen.getAllByText("Quel jour pour le repas ?")).toHaveLength(1);
  });

  it("sondage d'équipe : le nom de l'équipe ; résultats visibles : mention adaptée", () => {
    view(detail({ scope: "team", resultsVisibility: "respondents", results: { answered: 3, options: [{ id: O1, label: "Vendredi", count: 3 }, { id: O2, label: "Samedi", count: 0 }] } }));
    expect(screen.getByText("U15 (F)")).toBeTruthy();
    expect(screen.getByText("Les totaux sont visibles par ceux qui ont répondu, jamais les noms.")).toBeTruthy();
  });
});

describe("mention de visibilité des résultats", () => {
  it("staff : seul le staff voit les réponses, même si des résultats sont présents", () => {
    view(detail({ resultsVisibility: "staff", results: { answered: 1, options: [{ id: O1, label: "Vendredi", count: 1 }, { id: O2, label: "Samedi", count: 0 }] } }));
    expect(screen.getByText("Seuls les responsables du club voient les réponses.")).toBeTruthy();
    expect(screen.queryByText("Les totaux sont visibles par ceux qui ont répondu, jamais les noms.")).toBeNull();
  });

  it("répondants sans résultats (pas encore répondu) : mention « répondants », pas de barres", () => {
    view(detail({ resultsVisibility: "respondents", results: null }));
    expect(screen.getByText("Les totaux sont visibles par ceux qui ont répondu, jamais les noms.")).toBeTruthy();
    expect(screen.queryByText("Seuls les responsables du club voient les réponses.")).toBeNull();
    expect(document.querySelector("[data-result-bar]")).toBeNull();
  });
});

describe("personnes suivies", () => {
  it("une seule personne : pas de sélecteur", () => {
    view(detail());
    expect(screen.queryByRole("group", { name: "Je réponds pour" })).toBeNull();
    expect(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" })).toBeTruthy();
  });

  it("deux personnes : sélecteur, « répondu » sous le prénom, première sans réponse choisie", () => {
    view(detail({ people: [person("lina", "Lina", answered([O1])), person("adam", "Adam")] }));
    const group = within(screen.getByRole("group", { name: "Je réponds pour" }));
    expect(group.getByRole("button", { name: /Lina/ }).textContent).toContain("répondu");
    expect(group.getByRole("button", { name: /Adam/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Envoyer la réponse pour Adam" })).toBeTruthy();
  });

  it("envoi puis passage à la personne suivante sans réponse", async () => {
    const after = detail({ people: [person("lina", "Lina", answered([O2])), person("adam", "Adam")] });
    const client = view(detail({ people: [person("lina", "Lina"), person("adam", "Adam")] }), clientOf(after));
    fireEvent.click(screen.getByRole("radio", { name: "Samedi" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    await waitFor(() => expect(client.respond).toHaveBeenCalledWith("lina", { optionIds: [O2] }));
    expect(await screen.findByText("Réponse enregistrée pour Lina")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Envoyer la réponse pour Adam" })).toBeTruthy();
  });
});

describe("types de réponse", () => {
  it("choix unique : un seul choix à la fois, envoyé en optionIds", async () => {
    const client = view(detail());
    fireEvent.click(screen.getByRole("radio", { name: "Vendredi" }));
    fireEvent.click(screen.getByRole("radio", { name: "Samedi" }));
    expect(screen.getByRole("radio", { name: "Vendredi" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    await waitFor(() => expect(client.respond).toHaveBeenCalledWith("lina", { optionIds: [O2] }));
  });

  it("choix multiple : cases, plusieurs optionIds", async () => {
    const client = view(detail({ answerType: "multiple" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Vendredi" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Samedi" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    await waitFor(() => expect(client.respond).toHaveBeenCalledWith("lina", { optionIds: [O1, O2] }));
  });

  it("sans choix : refusé, rien n'est envoyé", () => {
    const client = view(detail());
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    expect(screen.getByText("Choisis une réponse avant de l'envoyer.")).toBeTruthy();
    expect(client.respond).not.toHaveBeenCalled();
  });

  it("texte libre : 1000 caractères avec compteur, vide refusé, envoyé en textAnswer", async () => {
    const client = view(detail({ answerType: "text" }));
    const box = screen.getByLabelText("Ta réponse") as HTMLTextAreaElement;
    expect(box.maxLength).toBe(1000);
    fireEvent.change(box, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    expect(screen.getByText("Écris ta réponse avant de l'envoyer.")).toBeTruthy();
    expect(client.respond).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: "Une salle plus grande" } });
    expect(screen.getByText("21 / 1000")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    await waitFor(() => expect(client.respond).toHaveBeenCalledWith("lina", { textAnswer: "Une salle plus grande" }));
  });

  it("modifier : la réponse donnée est préremplie", () => {
    view(detail({ people: [person("lina", "Lina", answered([O2]))] }));
    expect(screen.getByRole("radio", { name: "Samedi" }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("clôture et erreurs", () => {
  it("sondage clos : lecture seule avec la réponse donnée", () => {
    view(detail({ open: false, people: [person("lina", "Lina", answered([O1]))] }));
    expect(screen.queryByRole("button", { name: /Envoyer la réponse/ })).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText("Vendredi")).toBeTruthy();
    expect(screen.getByText("Le sondage est clos : il n'est plus possible de répondre.")).toBeTruthy();
  });

  it("409 POLL_CLOSED à l'envoi : bascule en lecture seule", async () => {
    const client: PollAnswerClient = { respond: vi.fn().mockRejectedValue(new ApiError(409, "POLL_CLOSED", "clos")) };
    view(detail(), client);
    fireEvent.click(screen.getByRole("radio", { name: "Vendredi" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    expect(await screen.findByText("Le sondage est clos : il n'est plus possible de répondre.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Envoyer la réponse/ })).toBeNull();
  });

  it("400 POLL_ANSWER_INVALID : message près du bouton", async () => {
    view(detail(), { respond: vi.fn().mockRejectedValue(new ApiError(400, "POLL_ANSWER_INVALID", "x")) });
    fireEvent.click(screen.getByRole("radio", { name: "Vendredi" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la réponse pour Lina" }));
    expect(await screen.findByText(/n'est pas valide/)).toBeTruthy();
  });
});

describe("résultats", () => {
  it("absents quand results est null", () => {
    view(detail());
    expect(screen.queryByText("Résultats")).toBeNull();
  });

  it("barres par option : % des répondants, sans aucun nom", () => {
    view(detail({ people: [person("lina", "Lina", answered([O1]))], results: { answered: 4, options: [{ id: O1, label: "Vendredi", count: 3 }, { id: O2, label: "Samedi", count: 1 }] } }));
    const results = within(screen.getByLabelText("Résultats"));
    expect(results.getByText("75 % des répondants")).toBeTruthy();
    expect(results.getByText("25 % des répondants")).toBeTruthy();
    expect((results.getByText("75 % des répondants").closest("li")!.querySelector(`[data-result-bar="${O1}"]`) as HTMLElement).style.width).toBe("75%");
    expect(results.queryByText(/Lina/)).toBeNull();
  });

  it("texte libre : le nombre de réponses seulement", () => {
    view(detail({ answerType: "text", results: { answered: 5 } }));
    expect(within(screen.getByLabelText("Résultats")).getByText("5 réponses")).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
  });
});

describe("message de relance", () => {
  const asked = { ...person("lina", "Lina"), reminded: true, reminderMessage: "Réponse avant mercredi.\nMerci !" };

  it("en haut du sondage, signé du club ou du coach, seulement pour la personne relancée", () => {
    view(detail({ people: [asked, person("adam", "Adam")] }));
    expect(screen.getByText("Message du club")).toBeTruthy();
    expect(screen.getByText(/Réponse avant mercredi/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Adam/ }));
    expect(screen.queryByText(/Réponse avant mercredi/)).toBeNull();
    cleanup();
    view(detail({ scope: "team", people: [asked] }));
    expect(screen.getByText("Message de ton coach")).toBeTruthy();
    expect(screen.getByText("Seuls les coachs et les responsables du club voient les réponses.")).toBeTruthy();
  });

  it("sondage clos : plus de message", () => {
    view(detail({ open: false, people: [asked] }));
    expect(screen.queryByText("Message du club")).toBeNull();
  });
});
