// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServicesStatusDto } from "@/lib/api/servicesStatus";

const { status, logError } = vi.hoisted(() => ({ status: vi.fn(), logError: vi.fn() }));
vi.mock("@/lib/api/server", () => ({ api: { services: { status } } }));
vi.mock("@/lib/logger", () => ({ logError }));
vi.mock("next/navigation", () => ({
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

import { ServicesStatus, since } from "./ServicesStatus";

const NOW = "2027-01-05T12:00:00.000Z";
const OK: ServicesStatusDto = {
  checkedAt: NOW,
  reminders: { state: "ok", lastAt: "2027-01-05T11:57:00.000Z", resumeOn: null },
  ffbb: { state: "ok", lastAt: "2027-01-05T11:20:00.000Z" },
  clubComputer: { state: "ok", lastAt: "2027-01-05T11:50:00.000Z", pending: 0 },
  emarque: { state: "ok", waiting: 0 },
};
const show = async (dto: ServicesStatusDto) => {
  status.mockResolvedValue(dto);
  render(await ServicesStatus({ clubId: "club-1" }));
};
const row = (title: string) => within(screen.getByText(title).closest("li")!);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("ServicesStatus", () => {
  it("tout tourne : quatre services, aucune consigne", async () => {
    await show(OK);
    expect(screen.getAllByText("En marche")).toHaveLength(4);
    expect(row("Rappels").getByText("Dernier passage il y a 3 min")).toBeTruthy();
    expect(screen.queryByText(/Vérifiez|prévenez/)).toBeNull();
  });

  it("ordinateur du club éteint avec du travail : dit quoi faire", async () => {
    await show({ ...OK, clubComputer: { state: "warning", lastAt: "2027-01-05T06:00:00.000Z", pending: 4 } });
    const computer = row("Ordinateur du club");
    expect(computer.getByText("Dernières nouvelles il y a 6 h, 4 demandes FBI en attente")).toBeTruthy();
    expect(computer.getByText("À vérifier")).toBeTruthy();
    expect(computer.getByText(/Vérifiez que l'ordinateur du club est allumé/)).toBeTruthy();
  });

  it("ordinateur du club sans nouvelles et sans travail : ni « En marche », ni alerte", async () => {
    await show({ ...OK, clubComputer: { state: "ok", lastAt: "2027-01-05T06:00:00.000Z", pending: 0 } });
    expect(row("Ordinateur du club").getByText("Sans nouvelles")).toBeTruthy();
    expect(screen.queryByText(/Vérifiez/)).toBeNull();
  });

  it("une pause des rappels n'est pas une alerte", async () => {
    await show({ ...OK, reminders: { ...OK.reminders, state: "paused", resumeOn: "2027-01-10" } });
    expect(row("Rappels").getByText("En pause")).toBeTruthy();
    expect(row("Rappels").getByText("Reprise le dimanche 10 janvier")).toBeTruthy();
  });

  it("jamais passé, et services non utilisés masqués", async () => {
    await show({ ...OK, ffbb: { state: "warning", lastAt: null }, clubComputer: { state: "off", lastAt: null, pending: 0 }, emarque: { state: "off", waiting: 0 } });
    expect(row("Calendrier FFBB").getByText("Aucune synchronisation réussie")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("lecture impossible : un message ; la redirection de connexion passe", async () => {
    status.mockRejectedValue(new Error("500"));
    render(await ServicesStatus({ clubId: "club-1" }));
    expect(screen.getByText("État des services indisponible")).toBeTruthy();
    expect(logError).toHaveBeenCalled();
    status.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(ServicesStatus({ clubId: "club-1" })).rejects.toThrow("NEXT_REDIRECT");
  });

  it.each([
    ["2027-01-05T11:59:40.000Z", "à l'instant"],
    ["2027-01-05T11:01:00.000Z", "il y a 59 min"],
    ["2027-01-03T13:00:00.000Z", "il y a 47 h"],
    ["2027-01-03T12:00:00.000Z", "il y a 2 jours"],
  ])("%s : %s", (at, label) => expect(since(at, NOW)).toBe(label));
});
