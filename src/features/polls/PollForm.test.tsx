// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PollDto } from "@/lib/api/polls";
import { NOTIFICATION_BODY, NOTIFICATION_TITLE } from "./PhonePreview";
import { PollForm, type PollFormClient } from "./PollForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);
beforeEach(() => push.mockClear());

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
const teams = [{ id: "t1", name: "U11 A", category: "U11", sexe: null, numeroEquipe: null, active: true }];

function makeClient(over: Partial<PollFormClient> = {}): PollFormClient {
  return {
    audiencePreview: vi.fn().mockResolvedValue({ targeted: 40, reachable: 37, unreachable: 3 }),
    create: vi.fn().mockResolvedValue(saved),
    update: vi.fn().mockResolvedValue(saved),
    send: vi.fn().mockResolvedValue({ ...saved, status: "sent" }),
    ...over,
  };
}

function setup(client = makeClient()) {
  render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={categories} groups={groups} teams={teams} />);
  return client;
}

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fill = () => {
  type(/^Titre/, "Repas de fin d'année");
  type(/^Intitulé/, "Quel jour pour le repas ?");
  type("Choix 1", "Vendredi");
  type("Choix 2", "Samedi");
};

describe("PollForm — réponses", () => {
  it("refuse un doublon et un libellé vide, sans rien enregistrer", () => {
    const client = setup();
    fill();
    type("Choix 2", "vendredi");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(screen.getByText("Deux choix ne peuvent pas avoir le même libellé.")).toBeTruthy();
    type("Choix 2", "  ");
    expect(screen.getByText("Chaque choix doit avoir un libellé.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
  });

  it("ajoute jusqu'à 20 choix puis bloque ; en retire jusqu'à 2", () => {
    setup();
    const add = screen.getByRole("button", { name: "Ajouter un choix" });
    for (let i = 0; i < 18; i += 1) fireEvent.click(add);
    expect(screen.getAllByLabelText(/^Choix \d+$/)).toHaveLength(20);
    expect((add as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 18; i += 1) fireEvent.click(screen.getAllByRole("button", { name: /^Retirer le choix/ })[0]!);
    expect(screen.getAllByLabelText(/^Choix \d+$/)).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /^Retirer le choix/ })).toBeNull();
  });

  it("texte libre : aucun choix, corps envoyé sans option", async () => {
    const client = setup();
    fireEvent.click(screen.getByRole("radio", { name: "Texte libre" }));
    expect(screen.queryByLabelText("Choix 1")).toBeNull();
    type(/^Titre/, "Fête");
    type(/^Intitulé/, "Une idée pour la fête ?");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    expect(vi.mocked(client.create).mock.calls[0]![0]).toMatchObject({ answerType: "text", options: [] });
  });
});

describe("PollForm — destinataires", () => {
  it("un changement d'audience appelle audience-preview après l'anti-rebond et affiche les 3 chiffres", async () => {
    const client = setup();
    await waitFor(() => expect(client.audiencePreview).toHaveBeenCalledWith({ type: "all" }));
    const counts = within(screen.getByLabelText("Effectifs de l'audience"));
    await waitFor(() => expect(counts.getByText("37")).toBeTruthy());
    expect(counts.getByText("Licenciés ciblés")).toBeTruthy();
    expect(counts.getByText("Joignables dans l'app")).toBeTruthy();
    expect(counts.getByText("Sans compte rattaché")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "Par catégorie" }));
    fireEvent.click(screen.getByRole("button", { name: /^U11/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Sans catégorie/ }));
    await waitFor(() => expect(client.audiencePreview).toHaveBeenLastCalledWith({ type: "categories", categories: ["U11", null], groups: [] }));
    // Anti-rebond : 1 appel pour « all », 1 seul pour les deux clics rapprochés.
    expect(vi.mocked(client.audiencePreview).mock.calls).toHaveLength(2);
  });

  it("catégories : « Sans catégorie » en dernier, avec le nombre ; équipes : sélection multiple", () => {
    setup();
    fireEvent.click(screen.getByRole("radio", { name: "Par catégorie" }));
    const buttons = within(screen.getByRole("group", { name: "Catégories d'âge" })).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["U1112", "U139", "Sans catégorie3"]);
    fireEvent.click(screen.getByRole("radio", { name: "Certaines équipes" }));
    expect(screen.getByRole("checkbox", { name: "U11 A" })).toBeTruthy();
  });
});

describe("PollForm — envoi", () => {
  it("confirmation, puis create, puis send, puis retour au détail", async () => {
    const client = setup();
    fill();
    const send = await screen.findByRole("button", { name: "Envoyer pour 37 licenciés" });
    fireEvent.click(send);
    const dialog = screen.getByRole("alertdialog", { name: "Envoyer ce sondage ?" });
    expect(dialog.textContent).toContain("37 licenciés joignables recevront une notification. Il ne pourra plus être modifié.");
    expect(client.create).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    await waitFor(() => expect(client.send).toHaveBeenCalledWith("poll-1"));
    expect(vi.mocked(client.create).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(client.send).mock.invocationCallOrder[0]!);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/c/demo/sondages/poll-1"));
  });

  it("un brouillon existant est mis à jour (update), pas recréé", async () => {
    const client = makeClient();
    const initial: PollDto = {
      id: "poll-9", scope: "club", title: "Repas", question: "Q ?", details: null, answerType: "single", options: [{ id: "a", position: 0, label: "A" }, { id: "b", position: 1, label: "B" }],
      audience: { type: "all", categories: [], teamIds: [], groups: [] }, status: "draft", resultsVisibility: "staff", autoRemind: true, open: false, closesAt: "2026-12-20T19:00:00.000Z",
      sentAt: null, closedAt: null, createdAt: "2026-12-10T10:00:00.000Z", targeted: null, reachable: null,
    };
    render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={categories} groups={groups} teams={teams} initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.update).toHaveBeenCalledWith("poll-9", expect.objectContaining({ question: "Q ?", closesAt: "2026-12-20T19:00:00.000Z" })));
    expect(client.create).not.toHaveBeenCalled();
  });

  it("CLOSES_AT_PAST s'affiche sous la date de fin", async () => {
    const client = setup(makeClient({ create: vi.fn().mockRejectedValue(new ApiError(400, "CLOSES_AT_PAST", "Date passée")) }));
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    const message = await screen.findByText("La date de clôture doit être dans le futur.");
    const field = screen.getByLabelText(/Date de fin/);
    expect(field.getAttribute("aria-describedby")).toContain(message.id);
    expect(push).not.toHaveBeenCalled();
    expect(client.send).not.toHaveBeenCalled();
  });

  it("sans titre : erreur sous le champ, rien n'est envoyé", () => {
    const client = setup();
    fill();
    type(/^Titre/, "   ");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    const message = screen.getByText("Donne un titre au sondage.");
    expect(screen.getByLabelText(/^Titre/).getAttribute("aria-describedby")).toContain(message.id);
    expect(client.create).not.toHaveBeenCalled();
  });

  it("81 caractères : erreur ; 80 : accepté", async () => {
    const client = setup();
    fill();
    type(/^Titre/, "x".repeat(81));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(screen.getByText("Le titre fait 80 caractères au plus.")).toBeTruthy();
    expect(client.create).not.toHaveBeenCalled();
    type(/^Titre/, "x".repeat(80));
    await waitFor(() => expect((screen.getByRole("button", { name: "Enregistrer le brouillon" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.create).toHaveBeenCalled());
  });

  it("espaces de début et de fin retirés à l'envoi ; compteur et aide affichés", async () => {
    const client = setup();
    fill();
    type(/^Titre/, "  Tournoi de Noël  ");
    expect(screen.getByText(/19\/80/)).toBeTruthy();
    expect(screen.getByText(/Court, visible sur la carte du sondage \(ex\. Tournoi de Noël\)\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    await waitFor(() => expect(client.create).toHaveBeenCalled());
    expect(vi.mocked(client.create).mock.calls[0]![0].title).toBe("Tournoi de Noël");
  });

  it("POLL_TITLE_REQUIRED du back s'affiche sous le titre", async () => {
    setup(makeClient({ create: vi.fn().mockRejectedValue(new ApiError(400, "POLL_TITLE_REQUIRED", "titre")) }));
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    const message = await screen.findByText("Donne un titre au sondage.");
    expect(screen.getByLabelText(/^Titre/).getAttribute("aria-describedby")).toContain(message.id);
  });

  it("l'aperçu montre le titre, puis la question en dessous", () => {
    setup();
    fill();
    const screenPreview = within(screen.getByTestId("answer-screen"));
    expect(screenPreview.getByText("Repas de fin d'année")).toBeTruthy();
    type(/^Intitulé/, "Quel jour ?");
    expect(screenPreview.getByText("Quel jour ?")).toBeTruthy();
  });

  it("un ancien brouillon sans titre s'ouvre avec le champ vide ; l'envoi exige un titre", () => {
    const client = makeClient();
    const initial = { id: "poll-9", scope: "club", title: null, question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "all", categories: [], teamIds: [], groups: [] }, status: "draft", resultsVisibility: "staff", autoRemind: true, open: false, closesAt: "2026-12-20T19:00:00.000Z", sentAt: null, closedAt: null, createdAt: "2026-12-10T10:00:00.000Z", targeted: null, reachable: null } as PollDto;
    render(<PollForm client={client} clubSlug="demo" timezone="Europe/Paris" categories={categories} groups={groups} teams={teams} initial={initial} />);
    expect((screen.getByLabelText(/^Titre/) as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
    expect(screen.getByText("Donne un titre au sondage.")).toBeTruthy();
    expect(client.update).not.toHaveBeenCalled();
  });

  it("POLL_EMPTY_AUDIENCE à l'envoi s'affiche près de l'action", async () => {
    setup(makeClient({ send: vi.fn().mockRejectedValue(new ApiError(409, "POLL_EMPTY_AUDIENCE", "vide")) }));
    fill();
    fireEvent.click(await screen.findByRole("button", { name: "Envoyer pour 37 licenciés" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Envoyer" }));
    expect(await screen.findByText(/aucun licencié joignable/)).toBeTruthy();
  });
});

describe("PollForm — aperçu sur le téléphone", () => {
  it("la notification ne contient jamais la question ; l'écran de réponse la reprend", () => {
    setup();
    type(/^Intitulé/, "Venez-vous au tournoi ?");
    type("Choix 1", "Oui");
    const notification = screen.getByTestId("notification");
    expect(notification.textContent).toContain(NOTIFICATION_TITLE);
    expect(notification.textContent).toContain(NOTIFICATION_BODY);
    expect(notification.textContent).not.toContain("tournoi");
    const answer = within(screen.getByTestId("answer-screen"));
    expect(answer.getByText("Venez-vous au tournoi ?")).toBeTruthy();
    expect(answer.getByText("Vie du club")).toBeTruthy();
    expect(answer.getByText("Oui")).toBeTruthy();
  });
});
