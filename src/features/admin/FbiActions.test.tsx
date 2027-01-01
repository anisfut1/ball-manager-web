// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const api = vi.hoisted(() => ({ testFbi: vi.fn(), processFbiJobs: vi.fn(), parseFbiDocuments: vi.fn(), triggerFbiScheduleReconciliation: vi.fn(), checkAllDerogations: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: api } }));

import { FbiActions } from "./FbiActions";

const QUEUED = "Demande enregistrée. L'ordinateur du club s'en charge.";
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const queue = (pending: number, clubComputerActive: boolean) => ({ claimed: 0, succeeded: 0, failed: 0, pending, clubComputerActive });

beforeEach(() => {
  vi.resetAllMocks();
  render(<FbiActions clubId="club-1" adminHref="/c/demo/admin" />);
});
afterEach(cleanup);

describe("FbiActions", () => {
  it("garde les cinq boutons", () => {
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Lire, Feuilles téléchargées", "Comparer, Calendrier", "Vérifier, Dérogations", "Voir, Demandes en attente", "Tester, Connexion"]);
    expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/c/demo/admin/feuilles?vue=toutes", "/c/demo/admin/issues", "/c/demo/admin/derogations"]);
  });

  it.each([
    ["Tester, Connexion", "testFbi"],
    ["Vérifier, Dérogations", "checkAllDerogations"],
  ] as const)("%s : une demande mise en attente est une information, pas une erreur", async (name, method) => {
    api[method].mockRejectedValue(new ApiError(409, "FBI_QUEUED_FOR_LOCAL_WORKER", QUEUED));
    click(name);
    await screen.findByText(QUEUED);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("une vraie erreur reste une erreur", async () => {
    api.testFbi.mockRejectedValue(new ApiError(409, "FBI_NOT_CONFIGURED", "FBI n'est pas configuré."));
    click("Tester, Connexion");
    expect((await screen.findByRole("alert")).textContent).toBe("FBI n'est pas configuré.");
  });

  it.each([
    [queue(0, true), /Rien en attente/],
    [queue(3, true), /L'ordinateur du club s'en charge : 3 demandes en attente/],
    [queue(1, false), /1 demande en attente de l'ordinateur du club, qui ne répond pas/],
  ])("opérations en attente : dit la vérité (%o)", async (state, text) => {
    api.processFbiJobs.mockResolvedValue(state);
    click("Voir, Demandes en attente");
    expect(await screen.findByText(text)).toBeTruthy();
    expect(api.processFbiJobs).toHaveBeenCalledTimes(1);
  });

  it("dérogations : trouvées et rattachées à un match", async () => {
    api.checkAllDerogations.mockResolvedValue({ derogationsFound: 3, matched: 2, unmatched: 1 });
    click("Vérifier, Dérogations");
    expect(await screen.findByText("3 dérogations trouvées sur FBI, 2 rattachées à un match.")).toBeTruthy();
  });

  it("calendrier déjà demandé : dit où en est la file", async () => {
    api.triggerFbiScheduleReconciliation.mockRejectedValue(new ApiError(409, "RECONCILE_SCHEDULE_ALREADY_QUEUED", "déjà"));
    api.processFbiJobs.mockResolvedValue(queue(1, true));
    click("Comparer, Calendrier");
    expect(await screen.findByText(/1 demande en attente, en général/)).toBeTruthy();
  });

  it("calendrier demandé, file illisible : ce n'est pas un échec", async () => {
    api.triggerFbiScheduleReconciliation.mockResolvedValue({ queued: true });
    api.processFbiJobs.mockRejectedValue(new Error("réseau"));
    click("Comparer, Calendrier");
    expect(await screen.findByText("Comparaison demandée à l'ordinateur du club.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("documents : lit tous les lots, puis résume", async () => {
    api.parseFbiDocuments
      .mockResolvedValueOnce({ candidatesExamined: 10, imported: 10, errors: 0 })
      .mockResolvedValueOnce({ candidatesExamined: 2, imported: 1, errors: 1 })
      .mockResolvedValue({ candidatesExamined: 0, imported: 0, errors: 0 });
    click("Lire, Feuilles téléchargées");
    expect((await screen.findByRole("alert")).textContent).toBe("12 feuilles lues, 11 importées, 1 en échec.");
  });
});
