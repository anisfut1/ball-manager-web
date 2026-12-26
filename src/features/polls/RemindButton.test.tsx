// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { RemindButton, type RemindClient } from "./RemindButton";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

beforeEach(() => refresh.mockClear());
afterEach(cleanup);

const NOW = new Date("2026-12-13T12:00:00Z");
const quota = { used: 1, max: 3, nextAllowedAt: null as string | null };
const reminders = (over = {}) => ({ used: 2, max: 3, nextAllowedAt: "2026-12-14T00:00:00.000Z", history: [], ...over });

function setup(over: { quota?: typeof quota; client?: RemindClient; count?: number } = {}) {
  const client = over.client ?? { remind: vi.fn().mockResolvedValue({ reminded: 13, reminders: reminders() }) };
  render(<RemindButton client={client} pollId="p1" quota={over.quota ?? quota} timezone="Europe/Paris" count={over.count ?? 13} label="Relancer les 13 sans réponse" categories={["U11"]} now={NOW} />);
  return client;
}
const open = () => fireEvent.click(screen.getByRole("button", { name: "Relancer les 13 sans réponse" }));

describe("bouton de relance", () => {
  it("désactivé avec la date si la prochaine relance est dans le futur", () => {
    setup({ quota: { used: 1, max: 3, nextAllowedAt: "2026-12-14T07:02:00.000Z" } });
    const button = screen.getByRole("button", { name: "Prochaine relance le 14 déc., 08:02" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("une date passée n'empêche pas la relance", () => {
    setup({ quota: { used: 1, max: 3, nextAllowedAt: "2026-12-13T08:00:00.000Z" } });
    expect((screen.getByRole("button", { name: "Relancer les 13 sans réponse" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("« Limite de 3 relances atteinte » à 3", () => {
    setup({ quota: { used: 3, max: 3, nextAllowedAt: null } });
    expect((screen.getByRole("button", { name: "Limite de 3 relances atteinte" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("fenêtre de relance", () => {
  it("annonce le nombre de personnes, la relance X sur 3 et la mention de l'historique", () => {
    setup();
    open();
    const dialog = screen.getByRole("dialog", { name: "Relancer les sans réponse" });
    expect(dialog.textContent).toContain("13 personnes seront relancées");
    expect(dialog.textContent).toContain("Relance 2 sur 3. Le message s'affiche en haut du sondage, pour les personnes relancées. La notification ne le montre pas.");
  });

  it("envoie catégories et message, affiche le toast et rafraîchit", async () => {
    const client = setup();
    open();
    fireEvent.change(screen.getByLabelText(/^Message/), { target: { value: "  On compte sur vous  " } });
    fireEvent.click(screen.getByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(client.remind).toHaveBeenCalledWith("p1", { categories: ["U11"], message: "On compte sur vous" }));
    expect(await screen.findByText("13 licenciés relancés")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("un message de plus de 300 caractères est refusé", () => {
    const client = setup();
    open();
    fireEvent.change(screen.getByLabelText(/^Message/), { target: { value: "x".repeat(301) } });
    expect(screen.getByText("300 caractères au plus.")).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Relancer" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(submit);
    expect(client.remind).not.toHaveBeenCalled();
  });

  it("409 REMIND_TOO_SOON : la date de error.details s'affiche à côté du bouton, qui se désactive", async () => {
    const remind = vi.fn().mockRejectedValue(new ApiError(409, "REMIND_TOO_SOON", "trop tôt", { nextAllowedAt: "2026-12-14T07:02:00.000Z" }));
    setup({ client: { remind } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Relancer" }));
    const message = await screen.findByText(/Prochaine relance possible le 14 déc\., 08:02/);
    expect(within(screen.getByRole("dialog")).getByText(message.textContent!)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.getByText(/Prochaine relance possible le 14 déc\., 08:02/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Prochaine relance le 14 déc., 08:02" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    ["REMIND_LIMIT_REACHED", /limite de relances est atteinte/],
    ["NOTHING_TO_REMIND", /tous les joignables ont répondu/],
    ["POLL_CLOSED", /sondage est clos/],
    ["POLL_NOT_SENT", /pas encore envoyé/],
  ])("409 %s traduit en phrase", async (code, pattern) => {
    setup({ client: { remind: vi.fn().mockRejectedValue(new ApiError(409, code, "x")) } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Relancer" }));
    expect(await screen.findByText(pattern)).toBeTruthy();
  });
});
