// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PollDto } from "@/lib/api/polls";
import { NOTIFICATION_BODY, NOTIFICATION_TITLE } from "./PhonePreview";
import { PollForm, type PollFormClient } from "./PollForm";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }) }));

afterEach(cleanup);
beforeEach(() => {
  replace.mockClear();
  window.history.replaceState(null, "", "/sondages/nouveau");
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});

const saved = { id: "poll-1", status: "draft" } as PollDto;
const categories = [
  { category: "U11", label: "U11", count: 12 },
  { category: "U13", label: "U13", count: 9 },
  { category: null, label: "Sans catégorie", count: 3 },
];
const groups = [
  { group: "staff" as const, label: "Staff", count: 6 },
  { group: "coaches" as const, label: "Coachs", count: 14 },
];
const teams = [
  { id: "t1", name: "U11 A", reachable: 12 },
  { id: "t2", name: "U13 B", reachable: 1 },
];
const DRAFT = { id: "poll-9", scope: "club", title: "Repas", question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "all", categories: [], teamIds: [], groups: [] }, status: "draft", resultsVisibility: "staff", autoRemind: true, open: false, closesAt: "2999-12-20T19:00:00.000Z", sentAt: null, closedAt: null, createdAt: "2026-12-10T10:00:00.000Z", targeted: null, reachable: null } as unknown as PollDto;

function makeClient(over: Partial<PollFormClient> = {}): PollFormClient {
  return {
    audiencePreview: vi.fn().mockResolvedValue({ targeted: 40, reachable: 37, unreachable: 3 }),
    create: vi.fn().mockResolvedValue(saved),
    update: vi.fn().mockResolvedValue({ ...saved, id: "poll-9" }),
    send: vi.fn().mockResolvedValue({ ...saved, status: "sent" }),
    ...over,
  };
}
function setup(client = makeClient(), initial?: PollDto) {
  render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={categories} groups={groups} teams={teams} initial={initial} />);
  return client;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
/** Ordinateur : le bouton à côté de l'aperçu (celui de l'étape 2, sur téléphone, est le même). */
const keep = () => fireEvent.click(screen.getAllByRole("button", { name: "Garder en brouillon" }).at(-1)!);
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fill = () => {
  type(/^Titre/, "Repas de fin d'année");
  type(/^Question/, "Quel jour pour le repas ?");
  type("Choix 1", "Vendredi");
  type("Choix 2", "Samedi");
};
const body = (client: PollFormClient) => vi.mocked(client.create).mock.calls[0]![0];
const ready = () => screen.findByText("37 personnes recevront une notification. Vous ne pourrez plus modifier le sondage.");

describe("écrire", () => {
  it("rien en rouge à l'ouverture ; un doublon ou un choix vide bloque, sans rien enregistrer", () => {
    const client = setup();
    expect(screen.queryByRole("alert")).toBeNull();
    fill();
    type("Choix 2", "vendredi");
    keep();
    expect(screen.getByText("Deux choix sont identiques.")).toBeTruthy();
    type("Choix 2", "  ");
    expect(screen.getByText("Un choix est vide.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
  });

  it("de 2 à 20 choix", () => {
    setup();
    const add = screen.getByRole<HTMLButtonElement>("button", { name: "Ajouter un choix" });
    for (let i = 0; i < 18; i += 1) fireEvent.click(add);
    expect(screen.getAllByLabelText(/^Choix \d+$/)).toHaveLength(20);
    expect(add.disabled).toBe(true);
    for (let i = 0; i < 18; i += 1) fireEvent.click(screen.getAllByRole("button", { name: /^Retirer le choix/ })[0]!);
    expect(screen.queryByRole("button", { name: /^Retirer le choix/ })).toBeNull();
  });

  it("titre : vide ou trop long, sous le champ ; espaces retirés à l'envoi ; texte libre sans choix", async () => {
    const client = setup();
    fill();
    pick("Texte libre");
    type(/^Titre/, "   ");
    keep();
    const message = screen.getByText("Donnez un titre au sondage.");
    expect(screen.getByLabelText(/^Titre/).getAttribute("aria-describedby")).toContain(message.id);
    type(/^Titre/, "x".repeat(81));
    expect(screen.getByText("Le titre fait 80 caractères au plus.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
    type(/^Titre/, "  Tournoi de Noël  ");
    keep();
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    expect(body(client)).toMatchObject({ title: "Tournoi de Noël", answerType: "text", options: [] });
  });

  it("fin : un raccourci remplit la date ; une date passée est refusée avant l'envoi", () => {
    const client = setup();
    fill();
    const date = screen.getByLabelText<HTMLInputElement>(/^Date de fin/);
    const before = date.value;
    click("2 semaines");
    expect(date.value).not.toBe(before);
    type(/^Date de fin/, "2020-01-01");
    keep();
    expect(screen.getByText("La date de fin doit être à venir.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
  });
});

describe("pour qui", () => {
  it("les chiffres suivent le choix, une seule demande pour deux appuis rapprochés", async () => {
    const client = setup();
    await ready();
    const counts = within(screen.getByRole("region", { name: "Combien de personnes" }));
    expect(counts.getByText("40")).toBeTruthy();
    expect(counts.getByText("sans compte")).toBeTruthy();
    pick("Catégories");
    expect(screen.queryByRole("region", { name: "Combien de personnes" })).toBeNull();
    click(/^U11/);
    click(/^Sans catégorie/);
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "categories", categories: ["U11", null], groups: [] }));
    expect(vi.mocked(client.audiencePreview).mock.calls).toHaveLength(2);
    expect(screen.getByText("Pour U11, Sans catégorie")).toBeTruthy();
  });

  it("catégories et encadrement avec leurs nombres ; tout choisir, effacer ; rien de choisi est refusé", async () => {
    const client = setup();
    fill();
    pick("Catégories");
    expect(screen.getByRole("button", { name: /^Staff/ }).textContent).toBe("Staff6");
    click("Tout choisir");
    expect(screen.getByText("Pour Staff, Coachs, U11, U13, Sans catégorie")).toBeTruthy();
    click("Effacer");
    keep();
    expect(screen.getByText("Choisissez au moins une catégorie ou un groupe.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
    click(/^Coachs/);
    keep();
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    expect(body(client).audience).toEqual({ type: "categories", categories: [], groups: ["coaches"] });
  });

  it("équipes : tuiles avec ceux qui sont joignables ; jamais « staff », ni groupes avec tout le club ou des équipes", async () => {
    const client = setup();
    fill();
    pick("Catégories");
    click(/^Staff/);
    pick("Équipes");
    expect(screen.getByRole("button", { name: /^U13 B/ }).textContent).toBe("U13 B1 joignable");
    click(/^U11 A/);
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "teams", teamIds: ["t1"] }));
    keep();
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    for (const audience of [...vi.mocked(client.audiencePreview).mock.calls.map((c) => c[0]), body(client).audience]) {
      expect(audience.type).not.toBe("staff");
      if (audience.type !== "categories") expect(audience).not.toHaveProperty("groups");
    }
  });
});

describe("envoyer", () => {
  it("dit à combien de personnes, enregistre puis envoie, et remplace la page du formulaire", async () => {
    const client = setup();
    fill();
    await ready();
    click("Envoyer le sondage");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/c/demo/sondages/poll-1?envoye=1"));
    expect(vi.mocked(client.create).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(client.send).mock.invocationCallOrder[0]!);
  });

  it("nombre illisible : rien ne part sans l'annoncer, on réessaie", async () => {
    const client = setup(makeClient({ audiencePreview: vi.fn().mockRejectedValueOnce(new Error("réseau")).mockResolvedValue({ targeted: 40, reachable: 37, unreachable: 3 }) }));
    fill();
    const retry = (await screen.findAllByRole("button", { name: "Réessayer" }))[0]!;
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Envoyer le sondage" }).disabled).toBe(true);
    fireEvent.click(retry);
    await ready();
    expect(client.audiencePreview).toHaveBeenCalledTimes(2);
  });

  it("envoi refusé : dit pourquoi ; un nouvel essai modifie le brouillon, il ne le recrée pas", async () => {
    const client = setup(makeClient({ send: vi.fn().mockRejectedValueOnce(new ApiError(409, "POLL_EMPTY_AUDIENCE", "vide")).mockResolvedValue(saved) }));
    fill();
    await ready();
    click("Envoyer le sondage");
    expect(await screen.findByText(/aucune personne choisie n'a de compte/)).toBeTruthy();
    click("Envoyer le sondage");
    await waitFor(() => expect(client.update).toHaveBeenCalledWith("poll-1", expect.anything()));
    expect(client.create).toHaveBeenCalledTimes(1);
  });

  it("refus de l'API rattaché à son champ ; réponse perdue : vérifier avant de recommencer", async () => {
    const client = setup(makeClient({ create: vi.fn().mockRejectedValueOnce(new ApiError(400, "CLOSES_AT_PAST", "x")).mockRejectedValue(new Error("réseau")) }));
    fill();
    keep();
    await waitFor(() => expect(screen.getByLabelText(/^Date de fin/).getAttribute("aria-invalid")).toBe("true"));
    keep();
    expect(await screen.findByText(/peut-être déjà enregistré/)).toBeTruthy();
    expect(client.send).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("brouillon repris", () => {
  it("modifié, pas recréé ; ancien groupe « staff » converti et annoncé", async () => {
    const client = setup(makeClient(), { ...DRAFT, audience: { type: "staff", categories: [], teamIds: [], groups: [] } } as PollDto);
    expect(screen.getByText("Ce brouillon visait l'ancien groupe Staff : il est converti en Staff et Coachs.")).toBeTruthy();
    keep();
    await waitFor(() => expect(client.update).toHaveBeenCalledWith("poll-9", expect.objectContaining({ question: "Q ?", audience: { type: "categories", categories: [], groups: ["staff", "coaches"] } })));
    expect(client.create).not.toHaveBeenCalled();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/c/demo/sondages/poll-9"));
  });

  it("ancien brouillon sans titre : le champ est vide, et demandé", () => {
    const client = setup(makeClient(), { ...DRAFT, title: null });
    expect(screen.getByLabelText<HTMLInputElement>(/^Titre/).value).toBe("");
    keep();
    expect(screen.getByText("Donnez un titre au sondage.")).toBeTruthy();
    expect(client.update).not.toHaveBeenCalled();
  });
});

describe("téléphone : trois étapes", () => {
  it("écrire, pour qui, aperçu ; on n'avance pas avec une erreur, seuls les champs de l'étape rougissent", async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    setup();
    pick("Catégories");
    click("Continuer");
    expect(screen.getByText("Donnez un titre au sondage.")).toBeTruthy();
    expect(screen.queryByText(/Choisissez au moins une catégorie/)).toBeNull();
    fill();
    click("Continuer");
    expect(window.location.search).toBe("?etape=2");
    click("Voir l'aperçu");
    expect(screen.getByText("Choisissez au moins une catégorie ou un groupe.")).toBeTruthy();
    click(/^U11/);
    click("Voir l'aperçu");
    expect(window.location.search).toBe("?etape=3");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Tout est bon ?");
  });
});

describe("téléphone : un refus se lit à l'étape où l'on est", () => {
  const phone = async (client: PollFormClient, step: 2 | 3) => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    setup(client);
    fill();
    click("Continuer");
    if (step === 3) click("Voir l'aperçu");
    await ready();
  };

  it("« Garder en brouillon » à l'étape 2 : l'échec s'écrit dans le formulaire", async () => {
    await phone(makeClient({ create: vi.fn().mockRejectedValue(new ApiError(409, "X", "x")) }), 2);
    fireEvent.click(screen.getAllByRole("button", { name: "Garder en brouillon" })[0]!);
    const form = within(screen.getByRole("form"));
    expect(await form.findByText(/n'a pas pu être enregistré/)).toBeTruthy();
  });

  it("envoi refusé sur un champ d'une autre étape : la raison est à côté du bouton", async () => {
    await phone(makeClient({ create: vi.fn().mockRejectedValue(new ApiError(400, "CLOSES_AT_PAST", "x")) }), 3);
    click("Envoyer le sondage");
    const all = await screen.findAllByText("La date de fin doit être à venir.");
    expect(all.some((el) => !screen.getByRole("form").contains(el))).toBe(true);
  });
});

describe("aperçu sur le téléphone", () => {
  it("la notification ne contient jamais la question ; l'écran de réponse la reprend, et tutoie comme le vrai", () => {
    setup();
    expect(screen.getByTestId("answer-screen").textContent).toContain("Ta question");
    type(/^Question/, "Qui vient au tournoi ?");
    type("Choix 1", "Oui");
    const notification = screen.getByTestId("notification");
    expect(notification.textContent).toContain(NOTIFICATION_TITLE);
    expect(notification.textContent).toContain(NOTIFICATION_BODY);
    expect(notification.textContent).not.toContain("tournoi");
    const answer = within(screen.getByTestId("answer-screen"));
    expect(answer.getByText("Qui vient au tournoi ?")).toBeTruthy();
    expect(answer.getByText("Vie du club")).toBeTruthy();
    expect(answer.getByText("Oui")).toBeTruthy();
  });
});
