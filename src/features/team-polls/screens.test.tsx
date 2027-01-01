// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { PollRecipientDto, PollResultsDto, TeamPollSummaryDto } from "@/lib/api/polls";
import * as f from "@/features/public-home/home.fixtures";
import { NewTeamPollApp } from "./TeamPollForm";
import { TeamPollResultsApp } from "./TeamPollResultsApp";
import { TeamPollsApp } from "./TeamPollsApp";
import { TeamPollsSection } from "./TeamPollsSection";

const api = vi.hoisted(() => ({ home: vi.fn(), teams: vi.fn(), list: vi.fn(), create: vi.fn(), results: vi.fn(), recipients: vi.fn(), remind: vi.fn(), close: vi.fn(), reopen: vi.fn(), remove: vi.fn(), setResultsVisibility: vi.fn(), replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
// Comme Next : l'adresse changée par `replaceState` se voit dans `useSearchParams`.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  for (const name of ["pushState", "replaceState"] as const) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => (original(...args), listeners.forEach((l) => l()));
  }
  const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
  const router = { replace: api.replace, push: api.push, refresh: api.refresh };
  return { useRouter: () => router, usePathname: () => "/public/demo/sondages", useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)) };
});
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: api.home }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicTeams: api.teams }));
vi.mock("@/lib/api/polls", () => ({ publicTeamPolls: { list: api.list, create: api.create, results: api.results, recipients: api.recipients, remind: api.remind, close: api.close, reopen: api.reopen, remove: api.remove, setResultsVisibility: api.setResultsVisibility } }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => ["as:coach", "as:enfant"] }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: () => <p>Porte</p> }));
const IDENTITY = { token: "as:coach" };
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: IDENTITY }) }));

const TOKENS = ["as:coach", "as:enfant"];
const TZ = "Europe/Paris";
const summary = (id: string, over: Partial<TeamPollSummaryDto> = {}): TeamPollSummaryDto => ({ id, scope: "team", audience: { type: "teams", categories: [], teamIds: [], groups: [] }, title: `Titre ${id}`, question: `Question ${id} ?`, answerType: "single", status: "sent", open: true, closesAt: "2099-12-28T18:00:00.000Z", closedAt: null, sentAt: "2026-12-20T10:00:00.000Z", teams: [f.U13], targeted: 12, reachable: 11, answered: 8, noResponse: 3, ...over });
const results = (over: Partial<PollResultsDto> = {}): PollResultsDto => ({
  pollId: "p1",
  title: "Titre p1",
  answerType: "single",
  status: "sent",
  open: true,
  closesAt: "2099-12-28T18:00:00.000Z",
  totals: { targeted: 12, reachable: 11, unreachable: 1, answered: 8, noResponse: 3, unreachableNoResponse: 1 },
  options: [{ id: "o1", label: "Oui", count: 6 }, { id: "o2", label: "Non", count: 2 }],
  byCategory: [],
  reminders: { used: 0, max: 3, nextAllowedAt: null, history: [] } as unknown as PollResultsDto["reminders"],
  resultsVisibility: "staff",
  nextAutoReminderAt: null,
  ...over,
});
const person = (firstName: string, over: Partial<PollRecipientDto> = {}): PollRecipientDto => ({ licencieId: firstName, firstName, lastName: "Exemple", category: null, team: f.U13, reachable: true, response: null, answeredAt: null, ...over });
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
/** Fenêtre ouverte : confirmation (`alertdialog`) ou relance (`dialog`). */
const dialog = () => waitFor(() => (screen.queryByRole("alertdialog") ?? screen.getByRole("dialog")) as HTMLElement);
const confirmWith = async (name: string) => fireEvent.click(within(await dialog()).getAllByRole("button", { name }).at(-1)!);

const screenIs = (kind: "téléphone" | "ordinateur") => void (window.matchMedia = ((query: string) => ({ matches: kind === "ordinateur", media: query })) as never);

beforeEach(() => {
  window.history.replaceState(null, "", "/public/demo/sondages");
  screenIs("téléphone");
  for (const mock of Object.values(api)) mock.mockReset();
  api.home.mockImplementation((_slug: string, token: string) => Promise.resolve(token === "as:coach" ? f.COACH_HOME : f.homeOf()));
  api.list.mockResolvedValue([summary("p1")]);
  api.results.mockResolvedValue(results());
  api.recipients.mockResolvedValue({ recipients: [person("Lina")], total: 1, nextCursor: null });
});
afterEach(cleanup);

describe("liste des sondages", () => {
  it("deux vues, gardées dans l'adresse : état, question, réponses, équipes, échéance, lien vers les réponses", async () => {
    api.list.mockResolvedValue([summary("p1"), summary("p2", { open: false, status: "closed", closedAt: "2026-12-20T18:00:00.000Z", teams: [f.U13, f.U15] })]);
    render(<TeamPollsApp clubSlug="demo" timezone={TZ} deleted={false} />);
    expect(await screen.findByText("Titre p1")).toBeTruthy();
    for (const part of ["Question p1 ?", "Ouvert", "8 réponses sur 11", "U13 (F)", "Jusqu'au 28 déc., 19:00"]) expect(text()).toContain(part);
    expect(screen.queryByText("Titre p2")).toBeNull();
    expect(screen.getByRole("link", { name: /Titre p1/ }).getAttribute("href")).toBe("/public/demo/sondages/p1/resultats");
    expect(api.list).toHaveBeenCalledWith("demo", TOKENS);
    fireEvent.click(screen.getByRole("radio", { name: "Terminés" }));
    for (const part of ["Titre p2", "Clos le 20 décembre", "U13 (F), U15 (M)", "Terminés depuis moins de 30 jours"]) expect(text()).toContain(part);
    expect(window.location.search).toBe("?vue=termines");
  });

  it("la fin la plus proche d'abord ; filtre d'équipe : « + » coche cette équipe, « Tout afficher » l'enlève", async () => {
    window.history.replaceState(null, "", "?equipe=t15");
    api.list.mockResolvedValue([summary("tard"), summary("tot", { closesAt: "2099-01-01T18:00:00.000Z" })]);
    render(<TeamPollsApp clubSlug="demo" timezone={TZ} deleted={false} />);
    expect(await screen.findByText("Rien pour U15 (M).")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Nouveau sondage" }).getAttribute("href")).toBe("/public/demo/sondages/nouveau?equipe=t15");
    click("Tout afficher");
    expect(screen.getAllByRole("link", { name: /Titre/ }).map((l) => l.getAttribute("href")!.split("/")[4])).toEqual(["tot", "tard"]);
  });

  it("aucun sondage : expliqué, avec le bouton pour en créer un", async () => {
    api.list.mockResolvedValue([]);
    render(<TeamPollsApp clubSlug="demo" timezone={TZ} deleted={false} />);
    expect(await screen.findByText("Aucun sondage pour l'instant")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Nouveau sondage" }).getAttribute("href")).toBe("/public/demo/sondages/nouveau");
  });

  it("panne : dite, « Réessayer » recharge", async () => {
    api.list.mockRejectedValueOnce(new Error("réseau"));
    render(<TeamPollsApp clubSlug="demo" timezone={TZ} deleted={false} />);
    expect(await screen.findByText(/Les sondages n'ont pas pu être chargés/)).toBeTruthy();
    click("Réessayer");
    expect(await screen.findByText("Titre p1")).toBeTruthy();
  });

  it("joueur ou parent : réservé aux coachs, aucune liste demandée", async () => {
    api.home.mockResolvedValue(f.homeOf());
    render(<TeamPollsApp clubSlug="demo" timezone={TZ} deleted={false} />);
    expect(await screen.findByText("Réservé aux coachs")).toBeTruthy();
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe("page de l'équipe", () => {
  it("trois sondages de CETTE équipe, puis « Tout voir » ; « Nouveau » coche l'équipe", async () => {
    api.list.mockResolvedValue(["a", "b", "c", "d"].map((id) => summary(id)).concat(summary("autre", { teams: [f.U15] })));
    render(<TeamPollsSection clubSlug="demo" teamId="t13" timezone={TZ} />);
    expect(await screen.findByText("Titre a")).toBeTruthy();
    expect(screen.queryByText("Titre d")).toBeNull();
    expect(screen.queryByText("Titre autre")).toBeNull();
    expect(screen.getByRole("link", { name: "Tout voir" }).getAttribute("href")).toBe("/public/demo/sondages");
    expect(screen.getByRole("link", { name: "Nouveau sondage" }).getAttribute("href")).toBe("/public/demo/sondages/nouveau?equipe=t13");
  });
});

describe("créer un sondage", () => {
  const fill = () => {
    fireEvent.change(screen.getByLabelText(/^Titre/), { target: { value: "Tournoi" } });
    fireEvent.change(screen.getByLabelText(/^Question/), { target: { value: "Qui vient ?" } });
    fireEvent.change(screen.getByLabelText("Choix 1"), { target: { value: "Oui" } });
    fireEvent.change(screen.getByLabelText("Choix 2"), { target: { value: "Non" } });
  };
  const open = async (initialTeamId: string | null = "t13") => {
    render(<NewTeamPollApp clubSlug="demo" timezone={TZ} initialTeamId={initialTeamId} />);
    await screen.findByRole("form", { name: "Nouveau sondage" });
  };
  const team = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

  it("équipe d'où l'on vient déjà cochée ; une équipe inconnue ne l'est jamais", async () => {
    await open();
    expect(team("U13 (F)")).toBe("true");
    expect(team("U15 (M)")).toBe("false");
    cleanup();
    await open("autre-club");
    expect(team("U13 (F)")).toBe("false");
  });

  it("rien en rouge à l'ouverture ; envoi incomplet : erreurs sous les champs, rien n'est envoyé", async () => {
    await open();
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    click("Envoyer le sondage");
    expect(await screen.findByText("Donne un titre au sondage.")).toBeTruthy();
    expect(screen.getByText("Écris la question.")).toBeTruthy();
    expect(screen.getByText("Un choix est vide.")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(api.create).not.toHaveBeenCalled();
  });

  it("aperçu, puis envoi ; rien ne part avant ; deux appuis, un seul envoi", async () => {
    api.create.mockResolvedValue({ id: "neuf" });
    await open();
    fill();
    click("Voir l'aperçu");
    expect(window.location.search).toBe("?etape=2");
    expect(text()).toContain("Les joueurs, parents et coachs de U13 (F) le recevront. Tu ne pourras plus le modifier.");
    expect(api.create).not.toHaveBeenCalled();
    click("Envoyer le sondage");
    fireEvent.click(screen.getByRole("button", { name: /Envoi/ }));
    await waitFor(() => expect(api.replace).toHaveBeenCalledWith("/public/demo/sondages/neuf/resultats?envoye=1"));
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.create.mock.calls[0]).toMatchObject(["demo", TOKENS, { title: "Tournoi", question: "Qui vient ?", options: ["Oui", "Non"], teamIds: ["t13"], resultsVisibility: "staff", autoRemind: true }]);
  });

  it("lien direct vers l'aperçu d'un formulaire vide : la première étape ; aperçu refusé tant qu'un champ manque", async () => {
    window.history.replaceState(null, "", "?etape=2");
    await open();
    expect(screen.queryByText("Tout est bon ?")).toBeNull();
    click("Voir l'aperçu");
    expect(await screen.findByText("Donne un titre au sondage.")).toBeTruthy();
    expect(screen.queryByText("Tout est bon ?")).toBeNull();
  });

  it("ordinateur : Entrée vérifie sans changer d'étape ni déplacer le curseur", async () => {
    screenIs("ordinateur");
    await open();
    fill();
    const field = screen.getByLabelText(/^Titre/);
    field.focus();
    fireEvent.submit(screen.getByRole("form"));
    fireEvent.change(field, { target: { value: "" } });
    expect(window.location.search).toBe("");
    expect(document.activeElement).toBe(field);
  });

  it("formulaire commencé : quitter demande ; vide : on part sans question", async () => {
    window.history.replaceState(null, "", "/public/demo/sondages/nouveau");
    await open();
    fireEvent.click(screen.getByRole("link", { name: "Sondages" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fill();
    fireEvent.click(screen.getByRole("link", { name: "Sondages" }));
    expect((await dialog()).textContent).toContain("Quitter sans envoyer ?");
    await confirmWith("Continuer à écrire");
    expect(api.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Sondages" }));
    await confirmWith("Quitter");
    await waitFor(() => expect(api.push).toHaveBeenCalledWith("/public/demo/sondages"));
  });

  it("refus de l'API : message clair, ce qui est écrit reste", async () => {
    api.create.mockRejectedValue(new ApiError(409, "TOO_MANY_OPEN_TEAM_POLLS", "Cette équipe a déjà 5 sondages ouverts : clos-en un avant d'en créer un autre."));
    await open();
    fill();
    click("Envoyer le sondage");
    expect(await screen.findByText(/déjà 5 sondages ouverts/)).toBeTruthy();
    expect((screen.getByLabelText(/^Titre/) as HTMLInputElement).value).toBe("Tournoi");
    expect(api.replace).not.toHaveBeenCalled();
  });

  it("aperçu : la notification du coach, l'équipe et les choix écrits", async () => {
    await open();
    fill();
    const preview = screen.getByRole("region", { name: "Aperçu sur le téléphone" });
    for (const part of ["Sondage de l'équipe", "Ton coach te pose une question", "U13 (F)", "Tournoi", "Oui"]) expect(preview.textContent).toContain(part);
  });
});

describe("suivre les réponses", () => {
  const open = async (justSent = false) => {
    render(<TeamPollResultsApp clubSlug="demo" pollId="p1" timezone={TZ} justSent={justSent} />);
    await screen.findByRole("heading", { name: "Qui a répondu quoi" });
  };

  it("titre, question, équipe, échéance, chiffres, barres et envoi confirmé", async () => {
    await open(true);
    for (const part of ["Titre p1", "Question p1 ?", "U13 (F)", "Ouvert", "Ouvert jusqu'au 28 déc., 19:00", "8 réponses, 3 sans réponse", "Envoyé à 12 personnes, dont 11 joignables.", "6 voix, 75 %", "2 voix, 25 %"]) expect(text()).toContain(part);
    expect(await screen.findByText("Lina Exemple")).toBeTruthy();
    expect(text()).toContain("U13 (F), pas encore répondu");
  });

  it("filtre par réponse : personne, réponse et date ; « Voir plus » ajoute la suite", async () => {
    await open();
    // La première liste d'abord : sinon c'est elle qui reçoit la réponse préparée pour le filtre.
    await screen.findByText("Lina Exemple");
    api.recipients.mockResolvedValueOnce({ recipients: [person("Noa", { response: { optionIds: ["o1"], optionLabels: ["Oui"], text: null }, answeredAt: "2026-12-21T17:00:00.000Z" })], total: 2, nextCursor: "suite" });
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrer les personnes" }), { target: { value: "option:o1" } });
    expect(await screen.findByText("Noa Exemple")).toBeTruthy();
    expect(text()).toContain("21 déc., 18:00");
    api.recipients.mockResolvedValueOnce({ recipients: [person("Sacha")], total: 2, nextCursor: null });
    click("Voir plus");
    expect(await screen.findByText("Sacha Exemple")).toBeTruthy();
    expect(screen.getByText("Noa Exemple")).toBeTruthy();
    expect(api.recipients).toHaveBeenLastCalledWith("demo", TOKENS, "p1", { status: "option:o1", cursor: "suite" });
  });

  it("cocher qui relancer : seules ces personnes, nommées ; le message reste après l'envoi", async () => {
    api.recipients.mockResolvedValue({ recipients: [person("Lina"), person("Noa")], total: 2, nextCursor: null });
    api.remind.mockResolvedValue({ reminded: 1, reminders: { used: 1, max: 3, nextAllowedAt: null, history: [] } });
    await open();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Choisir Noa Exemple" }));
    click("Relancer 1 personne");
    expect((await dialog()).textContent).toContain("Noa");
    await confirmWith("Envoyer la relance");
    await waitFor(() => expect(api.remind).toHaveBeenCalledWith("demo", TOKENS, "p1", { licencieIds: ["Noa"] }));
    expect(await screen.findByText("1 personne relancée")).toBeTruthy();
  });

  it("l'API n'a personne à relancer dans ce choix (le coach lui-même) : le dit, sans prétendre que tous ont répondu", async () => {
    api.remind.mockRejectedValue(new ApiError(409, "NOTHING_TO_REMIND", "x"));
    await open();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Choisir Lina Exemple" }));
    click("Relancer 1 personne");
    await confirmWith("Envoyer la relance");
    expect(await screen.findByText(/Personne à relancer dans ce choix.*ou c'est toi/)).toBeTruthy();
  });

  it.each([["clos", { open: false }], ["d'un autre, en lecture", { canManage: false }]])("sondage %s : rien à cocher", async (_label, over) => {
    api.results.mockResolvedValue(results(over));
    await open();
    await screen.findByText("Lina Exemple");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("texte libre : réponse entière, ni barres ni filtre par choix", async () => {
    const long = `Je peux prendre quatre enfants. ${"Voiture. ".repeat(60)}fin`;
    api.results.mockResolvedValue(results({ answerType: "text", options: [] }));
    api.recipients.mockResolvedValue({ recipients: [person("Lina", { response: { optionIds: [], optionLabels: [], text: long }, answeredAt: "2026-12-21T17:00:00.000Z" })], total: 1, nextCursor: null });
    await open();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "answered" } });
    expect((await screen.findByText(/Je peux prendre/)).textContent).toBe(long);
    expect(text()).toContain("Réponses libres");
    expect(text()).not.toContain("voix");
  });

  it("relancer : message envoyé avec toutes les personnes de l'appareil, puis chiffres rechargés", async () => {
    api.remind.mockResolvedValue({ reminded: 3, reminders: { used: 1, max: 3, nextAllowedAt: null } });
    await open();
    click("Relancer");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Merci !" } });
    await confirmWith("Envoyer la relance");
    await waitFor(() => expect(api.remind).toHaveBeenCalledWith("demo", TOKENS, "p1", { message: "Merci !" }));
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
    expect(api.refresh).not.toHaveBeenCalled();
  });

  it("relance trop tôt : la date permise, en tutoyant", async () => {
    api.remind.mockRejectedValue(new ApiError(409, "REMIND_TOO_SOON", "", { nextAllowedAt: "2099-12-26T06:00:00.000Z" }));
    await open();
    click("Relancer");
    await confirmWith("Envoyer la relance");
    expect(await screen.findByText(/Prochaine possible le 26 déc., 07:00/)).toBeTruthy();
  });

  it("relance bloquée : le bouton reste, la raison dessous", async () => {
    api.results.mockResolvedValue(results({ reminders: { used: 3, max: 3, nextAllowedAt: null, history: [] } as unknown as PollResultsDto["reminders"] }));
    await open();
    expect((screen.getByRole("button", { name: "Relancer" }) as HTMLButtonElement).disabled).toBe(true);
    expect(text()).toMatch(/Limite de 3 relances atteinte/);
  });

  it("clore après confirmation, puis recharger", async () => {
    api.close.mockResolvedValue({});
    await open();
    click(/^Clore le sondage/);
    await confirmWith("Clore le sondage");
    await waitFor(() => expect(api.close).toHaveBeenCalledWith("demo", TOKENS, "p1"));
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
  });

  it("clos : ni relance ni clôture ; rouvrir en gardant la date", async () => {
    api.results.mockResolvedValue(results({ open: false, status: "closed" }));
    api.reopen.mockResolvedValue({});
    await open();
    expect(screen.queryByRole("button", { name: /Relancer/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Clore/ })).toBeNull();
    click(/^Rouvrir le sondage/);
    await confirmWith("Rouvrir");
    await waitFor(() => expect(api.reopen).toHaveBeenCalledWith("demo", TOKENS, "p1", undefined));
    expect(await screen.findByText("Sondage rouvert")).toBeTruthy();
  });

  it("supprimer : confirmation avec le nombre de réponses, puis retour à la liste ; échec signalé", async () => {
    api.remove.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(undefined);
    await open();
    click("Supprimer le sondage");
    expect((await dialog()).textContent).toContain("Ses 8 réponses");
    await confirmWith("Supprimer le sondage");
    expect(await screen.findByText(/n'a pas pu être supprimé/)).toBeTruthy();
    click("Supprimer le sondage");
    await confirmWith("Supprimer le sondage");
    await waitFor(() => expect(api.replace).toHaveBeenCalledWith("/public/demo/sondages?supprime=1"));
  });

  it("inconnu ou d'une autre équipe : même message, sans dire lequel", async () => {
    api.results.mockRejectedValue(new ApiError(404, "POLL_NOT_FOUND", "Sondage introuvable."));
    render(<TeamPollResultsApp clubSlug="demo" pollId="p1" timezone={TZ} justSent={false} />);
    expect(await screen.findByText("Sondage introuvable")).toBeTruthy();
  });

  it("liste indisponible : les réponses s'affichent quand même", async () => {
    api.list.mockRejectedValue(new Error("réseau"));
    await open();
    expect(screen.getByRole("heading", { name: "Titre p1" })).toBeTruthy();
  });

  it("panne des résultats : « Réessayer »", async () => {
    api.results.mockRejectedValueOnce(new Error("réseau"));
    render(<TeamPollResultsApp clubSlug="demo" pollId="p1" timezone={TZ} justSent={false} />);
    expect(await screen.findByText("Réponses indisponibles")).toBeTruthy();
    click("Réessayer");
    expect(await screen.findByRole("heading", { name: "Qui a répondu quoi" })).toBeTruthy();
  });
});

describe("résultats montrés aux joueurs", () => {
  const box = () => screen.getByRole("switch", { name: /Montrer les résultats à ceux qui ont répondu/ });
  const open = async () => {
    render(<TeamPollResultsApp clubSlug="demo" timezone={TZ} pollId="p1" justSent={false} />);
    await screen.findByText("Titre p1");
  };

  it("désactivé par défaut ; activé après l'envoi, enregistré tout de suite ; relance automatique annoncée", async () => {
    api.results.mockResolvedValue(results({ nextAutoReminderAt: "2099-12-26T18:00:00.000Z" }));
    api.setResultsVisibility.mockResolvedValue({});
    await open();
    expect(text()).toContain("Prévue le 26 déc., 19:00, automatique");
    expect(box().getAttribute("aria-checked")).toBe("false");
    fireEvent.click(box());
    await waitFor(() => expect(api.setResultsVisibility).toHaveBeenCalledWith("demo", TOKENS, "p1", "respondents"));
    expect(box().getAttribute("aria-checked")).toBe("true");
  });

  it("échec : l'interrupteur revient et le dit", async () => {
    api.results.mockResolvedValue(results({ resultsVisibility: "respondents" }));
    api.setResultsVisibility.mockRejectedValue(new Error("réseau"));
    await open();
    fireEvent.click(box());
    expect(await screen.findByText(/Le réglage n'a pas été enregistré/)).toBeTruthy();
    expect(box().getAttribute("aria-checked")).toBe("true");
  });

  it("à la création : relance datée, impossible pour un sondage de 24 h", async () => {
    render(<NewTeamPollApp clubSlug="demo" timezone={TZ} initialTeamId="t13" />);
    const auto = await screen.findByRole("switch", { name: /Relance automatique/ });
    expect(auto.getAttribute("aria-checked")).toBe("true");
    click("24 h");
    expect(text()).toContain("Trop court pour une relance automatique. Tu pourras relancer à la main.");
    expect((auto as HTMLButtonElement).disabled).toBe(true);
    expect(auto.getAttribute("aria-checked")).toBe("false");
    click("1 semaine");
    expect(auto.getAttribute("aria-checked")).toBe("true");
  });
});
