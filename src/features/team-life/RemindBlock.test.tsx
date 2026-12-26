// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ReminderStatusDto } from "@/lib/api/teamLife";
import { RemindBlock } from "./RemindBlock";

afterEach(cleanup);

const match = { team: { id: "t", name: "U15 (F)" }, opponent: "Agde", startsAt: "2026-12-19T17:00:00.000Z" } as never;
const NOW = new Date("2026-12-13T12:00:00Z");
const quota = (over: Partial<ReminderStatusDto> = {}): ReminderStatusDto => ({ used: 0, max: 3, nextAllowedAt: null, history: [], ...over });
const entry = (over: Partial<ReminderStatusDto["history"][number]> = {}): ReminderStatusDto["history"][number] => ({ id: "r1", at: "2027-01-08T17:02:00.000Z", automatic: false, by: { kind: "licencie", firstName: "Sam" }, count: 3, message: null, ...over });

function view(props: { reminders?: ReminderStatusDto; remindedAt?: string | null; onRemind?: (m?: string) => Promise<void> } = {}) {
  const onRemind = props.onRemind ?? vi.fn().mockResolvedValue(undefined);
  render(<RemindBlock kind="availability" match={match} firstNames={["Lina", "Emma"]} remindedAt={props.remindedAt ?? null} reminders={props.reminders} timezone="Europe/Paris" onRemind={onRemind} now={NOW} />);
  return onRemind;
}
const buttons = () => screen.getAllByRole("button").map((b) => b.textContent);

describe("rendu historique (sans reminders ni historique)", () => {
  it("sans `reminders` : exactement le rendu d'avant, une relance en un clic", async () => {
    const onRemind = view();
    expect(screen.getByText("2 sans réponse").parentElement!.textContent).toBe("2 sans réponse : Lina, Emma");
    expect(buttons()).toEqual(["Relancer (2)", "Copier le message"]);
    expect(document.querySelector("details, textarea")).toBeNull();
    expect(screen.queryByText(/sur 3/)).toBeNull();
    expect(screen.queryByText("Voir les relances")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Relancer (2)" }));
    await waitFor(() => expect(onRemind).toHaveBeenCalledWith(undefined));
  });

  it("déjà relancé, sans reminders : « Relancer à nouveau » et la ligne « Relancé … »", () => {
    view({ remindedAt: "2026-12-12T10:00:00.000Z" });
    expect(buttons()).toEqual(["Relancer à nouveau", "Copier le message"]);
    expect(screen.getByText(/^Relancé .*, visible sur leur accueil\.$/)).toBeTruthy();
  });

  it("avec reminders mais aucune relance : mêmes boutons, ni « Relance X sur 3 » ni historique", () => {
    view({ reminders: quota() });
    expect(buttons()).toEqual(["Relancer (2)", "Copier le message"]);
    expect(screen.queryByText(/Relance \d sur 3/)).toBeNull();
    expect(screen.queryByText("Voir les relances")).toBeNull();
  });
});

describe("quota, historique et limites", () => {
  it("« Relance 2 sur 3 » après une relance ; historique replié avec auteur, nombre et message", () => {
    view({ reminders: quota({ used: 1, history: [entry({ message: "Merci de répondre" })] }) });
    expect(screen.getByText("Relance 2 sur 3")).toBeTruthy();
    expect(screen.getByText("Voir les relances")).toBeTruthy();
    expect(screen.getByText("8 janv., 18:02 · Sam")).toBeTruthy();
    expect(screen.getByText("3 personnes relancées")).toBeTruthy();
    expect(screen.getByText(/«.*Merci de répondre.*»/)).toBeTruthy();
    expect((screen.getByText("Voir les relances").closest("details") as HTMLDetailsElement).open).toBe(false);
  });

  it("relance automatique : « automatique » ; sans prénom : « Coach » n'est jamais inventé pour une relance automatique", () => {
    view({ reminders: quota({ used: 2, history: [entry({ id: "a", automatic: true, by: null }), entry({ id: "b", at: "2027-01-07T10:00:00.000Z", by: { kind: "user", firstName: null } })] }) });
    expect(screen.getByText("8 janv., 18:02 · automatique")).toBeTruthy();
    expect(screen.getByText("7 janv., 11:00 · Coach")).toBeTruthy();
  });

  it("bouton désactivé avec la date si nextAllowedAt est futur", () => {
    view({ remindedAt: "2026-12-13T08:00:00.000Z", reminders: quota({ used: 1, nextAllowedAt: "2026-12-14T07:02:00.000Z" }) });
    expect((screen.getByRole("button", { name: "Prochaine relance le 14 déc., 08:02" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("limite atteinte : « Limite de 3 relances atteinte », désactivé", () => {
    view({ reminders: quota({ used: 3 }) });
    expect((screen.getByRole("button", { name: "Limite de 3 relances atteinte" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("message et erreurs", () => {
  it("le message part dans l'appel, rogné ; mention de la notification générique", async () => {
    const onRemind = view({ reminders: quota() });
    expect(screen.getByText("Le message s'affiche sur l'accueil des personnes relancées. La notification ne le montre pas.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Message (facultatif)"), { target: { value: "  On compte sur vous  " } });
    fireEvent.click(screen.getByRole("button", { name: "Relancer (2)" }));
    await waitFor(() => expect(onRemind).toHaveBeenCalledWith("On compte sur vous"));
  });

  it("message de plus de 300 caractères : refusé, bouton désactivé", () => {
    const onRemind = view({ reminders: quota() });
    fireEvent.change(screen.getByLabelText("Message (facultatif)"), { target: { value: "x".repeat(301) } });
    expect(screen.getByText(/300 caractères au plus/)).toBeTruthy();
    const button = screen.getByRole("button", { name: "Relancer (2)" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onRemind).not.toHaveBeenCalled();
  });

  it("409 REMIND_TOO_SOON : la date de error.details s'affiche à côté du bouton, qui se désactive", async () => {
    const onRemind = vi.fn().mockRejectedValue(new ApiError(409, "REMIND_TOO_SOON", "x", { nextAllowedAt: "2026-12-14T07:02:00.000Z" }));
    view({ reminders: quota(), onRemind });
    fireEvent.click(screen.getByRole("button", { name: "Relancer (2)" }));
    expect(await screen.findByText(/Prochaine relance possible le 14 déc\., 08:02/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Prochaine relance le 14 déc., 08:02" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    ["REMIND_LIMIT_REACHED", /limite de relances est atteinte/],
    ["NOTHING_TO_REMIND", /tout le monde a répondu/],
    ["MATCH_CLOSED", /match est passé ou annulé/],
    ["TRAINING_CLOSED", /séance est passée ou annulée/],
  ])("409 %s traduit", async (code, pattern) => {
    view({ reminders: quota(), onRemind: vi.fn().mockRejectedValue(new ApiError(409, code, "x")) });
    fireEvent.click(screen.getByRole("button", { name: "Relancer (2)" }));
    expect(await screen.findByText(pattern)).toBeTruthy();
  });

  it("le partage du message est inchangé : copie du texte de relance", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    view({ reminders: quota() });
    fireEvent.click(within(document.body).getByRole("button", { name: "Copier le message" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("En attente : Lina, Emma.")));
  });
});
