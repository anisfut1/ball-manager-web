// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachTaskDto, CoachTaskListDto } from "@/lib/api/coachTasks";

vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/taches", { refresh }));
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
import { CoachTasksManager } from "./CoachTasksManager";

const COACHES = [["a", "Ada"], ["b", "Alix"], ["c", "Lou"], ["d", "Noa"]].map(([id, firstName]) => ({ id: id!, firstName: firstName!, lastName: "Exemple" }));
const done = (...ids: string[]) => COACHES.map((c) => ({ licencieId: c.id, done: ids.includes(c.id), doneAt: ids.includes(c.id) ? "2027-01-05T17:30:00Z" : null }));
const task = (over: Partial<CoachTaskDto>): CoachTaskDto => ({ id: "t1", title: "Envoyer la composition", notes: null, licencieId: null, recurrence: "weekly", startWeek: "2026-11-30", dueThisWeek: true, targets: done("a"), ...over });
const LIST: CoachTaskListDto = {
  week: "2027-01-04",
  coaches: COACHES,
  tasks: [task({}), task({ id: "t2", title: "Bilan", notes: "Avant le 10", recurrence: "once", licencieId: "b", targets: [{ licencieId: "b", done: false, doneAt: null }] }), task({ id: "t3", title: "Licences", recurrence: "monthly", dueThisWeek: false, targets: [] })],
};
const client = { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), history: vi.fn() };
const show = (initial = LIST) => render(<CoachTasksManager client={client} playersHref="/joueurs" initial={initial} timeZone="Europe/Paris" />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const text = () => document.body.textContent ?? "";
const pickCoach = (name: RegExp) => {
  click(/^Filtrer/);
  fireEvent.click(screen.getByRole("radio", { name }), { detail: 1 });
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-06T10:00:00Z"), toFake: ["Date"] });
  for (const mock of Object.values(client)) mock.mockReset().mockResolvedValue(undefined);
  client.list.mockResolvedValue(LIST);
  client.history.mockResolvedValue([]);
  window.history.replaceState(null, "", "/taches");
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Tâches des coachs", () => {
  it("la semaine : ce qui est fait, ce qui manque, et le reste à part", () => {
    show();
    expect(text()).toContain("4 au 10 janvier");
    expect(text()).toContain("1 faite sur 5");
    expect(screen.getByRole("button", { name: /^Envoyer la composition/ }).textContent).toBe("Envoyer la compositionChaque semaine, tous les coachs1 sur 4, il manque 3 coachs");
    expect(screen.getByRole("button", { name: /^Bilan/ }).textContent).toBe("BilanUne seule fois, Alix ExempleÀ faire");
    expect(within(screen.getByRole("region", { name: "Pas cette semaine" })).getByRole("button", { name: /^Licences/ })).toBeTruthy();
    cleanup();
    show({ ...LIST, tasks: [task({ targets: done("a", "c") }), task({ id: "t4", targets: done("a", "b", "c", "d") })] });
    expect(text()).toContain("2 sur 4, il manque Alix et Noa");
    expect(text()).toContain("Tout est fait");
  });

  it("un seul coach : ses tâches et son état, gardé dans l'adresse", () => {
    show();
    pickCoach(/^Ada/);
    expect(window.location.search).toBe("?coach=a");
    expect(text()).toContain("Tout est fait");
    expect(screen.queryByRole("button", { name: /^Bilan/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Envoyer la composition/ }).textContent).toContain("Faite");
  });

  it("changer de semaine : la dernière demandée gagne ; un échec garde la semaine affichée et le dit", async () => {
    const answers: ((value: CoachTaskListDto) => void)[] = [];
    client.list.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    show();
    click("Semaine suivante");
    click("Semaine précédente");
    click("Semaine précédente");
    // Deux appuis rapides comptent : on part de la semaine demandée, pas de celle encore affichée.
    expect(client.list.mock.calls).toEqual([["2027-01-11"], ["2027-01-04"], ["2026-12-28"]]);
    await act(async () => answers[2]!({ ...LIST, week: "2026-12-28" }));
    await act(async () => answers[0]!({ ...LIST, week: "2027-01-11" }));
    expect(text()).toContain("28 décembre au 3 janvier");
    expect(window.location.search).toBe("?semaine=2026-12-28");
    client.list.mockRejectedValue(new Error("réseau"));
    click("Semaine suivante");
    expect((await screen.findByRole("alert")).textContent).toContain("Cette semaine n'a pas pu être lue.");
    expect(text()).toContain("28 décembre au 3 janvier");
    client.list.mockResolvedValue(LIST);
    click("Revenir à cette semaine");
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("« Retour » : la semaine de l'adresse, même si la page gardée en montre une autre ; page quittée, l'adresse ne bouge plus", async () => {
    window.history.replaceState(null, "", "/taches?semaine=2027-01-11");
    client.list.mockResolvedValue({ ...LIST, week: "2027-01-11" });
    const { unmount } = show();
    await waitFor(() => expect(text()).toContain("11 au 17 janvier"));
    let answer: (value: CoachTaskListDto) => void = () => undefined;
    client.list.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    click("Semaine suivante");
    unmount();
    window.history.replaceState(null, "", "/matchs");
    await act(async () => answer({ ...LIST, week: "2027-01-18" }));
    expect(window.location.search).toBe("");
  });

  it("toucher une tâche : précisions, qui l'a faite et quand, modifier, historique", async () => {
    show();
    click(/^Envoyer la composition/);
    const sheet = () => within(screen.getByRole("dialog"));
    expect(sheet().getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Alix ExempleÀ faire", "Lou ExempleÀ faire", "Noa ExempleÀ faire", "Ada Exemplemardi 5 janvier à 18:30Faite"]);
    fireEvent.click(sheet().getByRole("button", { name: "Modifier" }));
    fireEvent.change(screen.getByLabelText(/^Tâche/), { target: { value: "Envoyer l'équipe" } });
    click("Enregistrer");
    expect(await screen.findByText("Tâche modifiée")).toBeTruthy();
    expect(client.update).toHaveBeenCalledWith("t1", { title: "Envoyer l'équipe" });
    click(/^Bilan/);
    expect(sheet().getByText("Avant le 10")).toBeTruthy();
    click("Historique de cette tâche");
    await waitFor(() => expect(client.history).toHaveBeenCalledWith({ taskId: "t2", licencieId: undefined }));
  });

  it("supprimer demande, et prévient pour l'historique", async () => {
    show();
    click(/^Bilan/);
    click("Supprimer");
    const question = within(await screen.findByRole("alertdialog", { name: "Supprimer « Bilan » ?" }));
    expect(question.getByText(/avec l'historique/)).toBeTruthy();
    fireEvent.click(question.getByRole("button", { name: "Supprimer la tâche" }));
    expect(await screen.findByText("Tâche supprimée")).toBeTruthy();
    expect(client.remove).toHaveBeenCalledWith("t2");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("nouvelle tâche : un nom est demandé ; le coach affiché et la semaine sont proposés ; le focus reste dans le champ", async () => {
    show();
    pickCoach(/^Alix/);
    click("Nouvelle tâche");
    click("Ajouter");
    expect(await screen.findByText("Il manque le nom de la tâche.")).toBeTruthy();
    const title = screen.getByLabelText<HTMLInputElement>(/^Tâche/);
    title.focus();
    for (const value of ["S", "Sa", "Saisir"]) {
      fireEvent.change(title, { target: { value } });
      expect(document.activeElement).toBe(title);
    }
    click("Ajouter");
    await waitFor(() => expect(client.create).toHaveBeenCalledWith({ title: "Saisir", notes: null, licencieId: "b", recurrence: "weekly", startWeek: "2027-01-04" }));
  });

  it("historique : du coach choisi, jour par jour ; une panne se dit et se réessaie", async () => {
    client.history.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue([{ id: "e1", taskId: "t1", taskTitle: "Composition", licencieId: "a", firstName: "Ada", lastName: "Exemple", week: "2027-01-04", action: "unchecked", at: "2027-01-05T17:30:05Z" }]);
    window.history.replaceState(null, "", "/taches?vue=historique&coach=a");
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    const day = within(await screen.findByRole("region", { name: "mardi 5 janvier 2027" }));
    expect(day.getByRole("listitem").textContent).toMatch(/Ada Exemple a décoché «\s?Composition\s?»/);
    expect(day.getByText("18:30:05")).toBeTruthy();
    expect(client.history).toHaveBeenLastCalledWith({ taskId: undefined, licencieId: "a" });
  });

  it("aucun coach : dit où donner le rôle", () => {
    show({ ...LIST, coaches: [], tasks: [] });
    expect(screen.getByRole("link", { name: "liste des joueurs" }).getAttribute("href")).toBe("/joueurs");
  });
});
