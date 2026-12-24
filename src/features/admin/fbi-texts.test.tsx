// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const integrations = { processFbiJobs: vi.fn(), triggerFfbbSync: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations } }));

const { ProcessFbiJobsButton } = await import("./ProcessFbiJobsButton");
const { TriggerFfbbSyncButton } = await import("./TriggerFfbbSyncButton");

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("messages des boutons d'intégration", () => {
  it.each([[1, "1 opération traitée, 1 réussie."], [2, "2 opérations traitées, 2 réussies."]])("opérations FBI : accord pour %i", async (n, message) => {
    integrations.processFbiJobs.mockResolvedValueOnce({ claimed: n, succeeded: n, failed: 0 }).mockResolvedValue({ claimed: 0, succeeded: 0, failed: 0 });
    render(<ProcessFbiJobsButton clubId="c1" />);
    fireEvent.click(screen.getByRole("button", { name: "Lancer les opérations FBI en attente" }));
    // Pause de 5 s entre deux lots (garde-fou anti-blocage FBI).
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByText(message)).toBeTruthy();
  });

  it("synchronisation FFBB : le statut est en français", async () => {
    integrations.triggerFfbbSync.mockResolvedValue({ status: "success" });
    render(<TriggerFfbbSyncButton clubId="c1" />);
    fireEvent.click(screen.getByRole("button", { name: "Relancer maintenant" }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText(/Réussie/)).toBeTruthy();
    expect(screen.queryByText(/success/)).toBeNull();
  });
});
