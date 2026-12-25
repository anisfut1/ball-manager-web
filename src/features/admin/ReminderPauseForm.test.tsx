// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const { set, end, get, logError } = vi.hoisted(() => ({ set: vi.fn(), end: vi.fn(), get: vi.fn(), logError: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { reminderPause: { set, end } } }));
vi.mock("@/lib/api/server", () => ({ api: { reminderPause: { get } } }));
vi.mock("@/lib/logger", () => ({ logError }));
vi.mock("next/navigation", () => ({
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

import { ReminderPauseForm } from "./ReminderPauseForm";
import { ReminderPausePanel } from "./ReminderPausePanel";

const ACTIVE = { from: "2026-12-25", resumeOn: "2027-01-04", active: true };
const show = (initialPause: typeof ACTIVE | null = null) => render(<ReminderPauseForm clubId="club-1" today="2026-12-25" initialPause={initialPause} />);
const pickResume = (value: string) => fireEvent.change(screen.getByLabelText(/Reprise le/), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  set.mockResolvedValue(ACTIVE);
  end.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("ReminderPauseForm", () => {
  it("met en pause et annonce le jour de reprise", async () => {
    show();
    pickResume("2027-01-04");
    click("Mettre en pause");
    expect(await screen.findByText("Rappels en pause, reprise le lundi 4 janvier")).toBeTruthy();
    expect(set).toHaveBeenCalledWith("club-1", { from: "2026-12-25", resumeOn: "2027-01-04" });
    expect(screen.getByRole("button", { name: "Modifier la pause" })).toBeTruthy();
  });

  it("refuse une date manquante ou une reprise avant le début, sans appeler l'API", () => {
    show();
    click("Mettre en pause");
    expect(screen.getByText(/Choisissez le début/)).toBeTruthy();
    pickResume("2026-12-25");
    click("Mettre en pause");
    expect(screen.getByText(/après le début/)).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
  });

  it("reprend maintenant", async () => {
    show(ACTIVE);
    click("Reprendre maintenant");
    expect(await screen.findByText("Les rappels ont repris.")).toBeTruthy();
    expect(end).toHaveBeenCalledWith("club-1");
    expect(screen.queryByText(/Rappels en pause/)).toBeNull();
  });

  it("une pause programmée s'annule", async () => {
    show({ ...ACTIVE, from: "2026-12-28", active: false });
    expect(screen.getByText("Pause prévue du lundi 28 décembre, reprise le lundi 4 janvier")).toBeTruthy();
    click("Annuler la pause");
    expect(await screen.findByText("Pause annulée.")).toBeTruthy();
  });

  it("montre l'erreur de l'API et garde la pause affichée", async () => {
    set.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Une pause dure 3 mois au plus."));
    end.mockRejectedValue(new Error("réseau"));
    show(ACTIVE);
    pickResume("2027-09-01");
    click("Modifier la pause");
    expect(await screen.findByText("Une pause dure 3 mois au plus.")).toBeTruthy();
    click("Reprendre maintenant");
    expect(await screen.findByText("Enregistrement impossible. Réessayez.")).toBeTruthy();
    expect(screen.getByText(/Rappels en pause/)).toBeTruthy();
  });
});

describe("ReminderPausePanel", () => {
  const panel = () => ReminderPausePanel({ clubId: "club-1", timezone: "Europe/Paris" });
  it("affiche la pause lue", async () => {
    get.mockResolvedValue(ACTIVE);
    render(await panel());
    expect(screen.getByText(/reprise le lundi 4 janvier/)).toBeTruthy();
  });
  it("lecture impossible : un message, sans formulaire ; la redirection de connexion passe", async () => {
    get.mockRejectedValue(new Error("500"));
    render(await panel());
    expect(screen.getByText("Pause des rappels indisponible")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(logError).toHaveBeenCalled();
    get.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(panel()).rejects.toThrow("NEXT_REDIRECT");
  });
});
