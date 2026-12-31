// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ReminderStatusDto } from "@/lib/api/teamLife";
import { RemindBlock, remindSubject, reminderText } from "./RemindBlock";

afterEach(cleanup);

const match = { team: { id: "t", name: "U15 (F)" }, opponent: "Agde", startsAt: "2026-12-19T17:00:00.000Z" } as never;
const NOW = new Date("2026-12-13T12:00:00Z");
const quota = (over: Partial<ReminderStatusDto> = {}): ReminderStatusDto => ({ used: 0, max: 3, nextAllowedAt: null, history: [], ...over });
const entry = (over: Partial<ReminderStatusDto["history"][number]> = {}): ReminderStatusDto["history"][number] => ({ id: "r1", at: "2027-01-08T17:02:00.000Z", automatic: false, by: { kind: "licencie", firstName: "Sam" }, count: 3, message: null, ...over });

function view(props: { reminders?: ReminderStatusDto; onRemind?: (m?: string) => Promise<void> } = {}) {
  const onRemind = props.onRemind ?? vi.fn().mockResolvedValue(undefined);
  render(<RemindBlock kind="availability" team="U15 (F)" text={reminderText("availability", match, ["Lina", "Emma"], "Europe/Paris")} firstNames={["Lina", "Emma"]} reminders={props.reminders ?? quota()} timezone="Europe/Paris" onRemind={onRemind} now={NOW} />);
  return onRemind;
}
const open = () => {
  fireEvent.click(screen.getByRole("button", { name: "Relancer" }));
  return within(screen.getByRole("dialog"));
};
const send = () => fireEvent.click(screen.getByRole("button", { name: "Envoyer la relance" }));
const copy = () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return writeText;
};

describe("la ligne : qui, combien de fois, et pourquoi pas", () => {
  it("jamais relancé : prénoms et bouton ; ni quota ni historique", () => {
    view();
    expect(screen.getByText("2 sans réponse")).toBeTruthy();
    expect(screen.getByText("Lina et Emma")).toBeTruthy();
    expect(screen.queryByText(/envoyée le/)).toBeNull();
    expect(screen.queryByText("Voir les relances")).toBeNull();
  });

  it("déjà relancé : quand, combien de fois ; historique replié avec auteur, nombre et message", () => {
    view({ reminders: quota({ used: 1, history: [entry({ message: "Merci de répondre" })] }) });
    expect(screen.getByText("Relance 1 sur 3 envoyée le 8 janv., 18:02")).toBeTruthy();
    expect(screen.getByText("8 janv., 18:02, Sam")).toBeTruthy();
    expect(screen.getByText("3 personnes relancées")).toBeTruthy();
    expect(screen.getByText(/«.*Merci de répondre.*»/)).toBeTruthy();
    expect((screen.getByText("Voir les relances").closest("details") as HTMLDetailsElement).open).toBe(false);
  });

  it("relance automatique : « automatique » ; sans prénom : « Coach » n'est jamais inventé pour une relance automatique", () => {
    view({ reminders: quota({ used: 2, history: [entry({ id: "a", automatic: true, by: null }), entry({ id: "b", at: "2027-01-07T10:00:00.000Z", by: { kind: "user", firstName: null } })] }) });
    expect(screen.getByText("8 janv., 18:02, automatique")).toBeTruthy();
    expect(screen.getByText("7 janv., 11:00, Coach")).toBeTruthy();
  });

  it.each([
    ["Prochaine relance le 14 déc., 08:02", quota({ used: 1, nextAllowedAt: "2026-12-14T07:02:00.000Z" })],
    ["Limite de 3 relances atteinte", quota({ used: 3 })],
  ])("bloquée : « %s », et le message peut encore se copier", async (reason, reminders) => {
    const writeText = copy();
    view({ reminders });
    expect(screen.getByText(reason)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Relancer" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Copier le message" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("En attente : Lina, Emma.")));
    expect(await screen.findByRole("button", { name: "Message copié" })).toBeTruthy();
  });
});

describe("le panneau", () => {
  it("dit qui et quoi ; rien ne part à l'ouverture ; le message part rogné, puis le panneau se ferme", async () => {
    const onRemind = view({ reminders: quota({ used: 1 }) });
    const panel = open();
    expect(screen.getByRole("dialog", { name: "Relancer 2 familles" })).toBeTruthy();
    expect(panel.getByText("Lina et Emma n'ont pas encore donné leurs disponibilités")).toBeTruthy();
    expect(panel.getByText(/pas dans la notification\. Relance 2 sur 3\./)).toBeTruthy();
    expect(onRemind).not.toHaveBeenCalled();
    fireEvent.change(panel.getByLabelText(/Message/), { target: { value: "  On compte sur vous  " } });
    send();
    await waitFor(() => expect(onRemind).toHaveBeenCalledWith("On compte sur vous"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("seniors : « joueurs », ils répondent eux-mêmes ; au-delà de cinq prénoms, le nombre suffit", () => {
    expect(remindSubject("convocation", "SM", ["Alix", "Noa"]).title).toBe("Relancer 2 joueurs");
    expect(remindSubject("convocation", "U13 F", ["Alix"])).toEqual({ title: "Relancer 1 famille", description: "Alix n'a pas encore répondu à la convocation" });
    expect(remindSubject("training", "U13 F", ["A", "B", "C", "D", "E", "F", "G"]).description).toMatch(/^A, B, C, D et 3 autres n'ont/);
  });

  it("deux appuis : un seul envoi", async () => {
    let done = () => {};
    const onRemind = view({ onRemind: vi.fn(() => new Promise<void>((resolve) => (done = resolve))) });
    open();
    send();
    fireEvent.click(screen.getByRole("button", { name: "Envoi…" }));
    expect(onRemind).toHaveBeenCalledTimes(1);
    done();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("message de plus de 300 caractères : refusé", () => {
    const onRemind = view();
    fireEvent.change(open().getByLabelText(/Message/), { target: { value: "x".repeat(301) } });
    expect(screen.getByText("300 caractères au plus")).toBeTruthy();
    send();
    expect(onRemind).not.toHaveBeenCalled();
  });

  it("409 REMIND_TOO_SOON : la date du serveur s'écrit dans le panneau, puis sur la ligne", async () => {
    view({ onRemind: vi.fn().mockRejectedValue(new ApiError(409, "REMIND_TOO_SOON", "x", { nextAllowedAt: "2026-12-14T07:02:00.000Z" })) });
    open();
    send();
    expect(await screen.findByText(/Prochaine relance possible le 14 déc\., 08:02/)).toBeTruthy();
    expect(screen.getByText("Prochaine relance le 14 déc., 08:02")).toBeTruthy();
  });

  it.each([
    ["REMIND_LIMIT_REACHED", /limite de relances est atteinte/],
    ["NOTHING_TO_REMIND", /tout le monde a répondu/],
    ["MATCH_CLOSED", /match est passé ou annulé/],
    ["TRAINING_CLOSED", /séance est passée ou annulée/],
  ])("409 %s traduit, le panneau et le message restent", async (code, pattern) => {
    view({ onRemind: vi.fn().mockRejectedValue(new ApiError(409, code, "x")) });
    fireEvent.change(open().getByLabelText(/Message/), { target: { value: "Merci" } });
    send();
    expect(await screen.findByText(pattern)).toBeTruthy();
    expect((screen.getByLabelText(/Message/) as HTMLTextAreaElement).value).toBe("Merci");
  });
});
