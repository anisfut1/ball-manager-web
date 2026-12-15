// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeletePollAction } from "./DeletePollAction";
import { BrowserPollActions } from "./BrowserPanels";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
const apiRemove = vi.fn();
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { polls: { remove: (...a: unknown[]) => apiRemove(...a), close: vi.fn(), remind: vi.fn(), exportCsv: vi.fn(), recipients: vi.fn() } } }));

beforeEach(() => {
  push.mockClear();
  apiRemove.mockReset();
});
afterEach(cleanup);

const view = (over: { scope?: "club" | "team"; answered?: number; remove?: () => Promise<void> } = {}) =>
  render(<DeletePollAction clubSlug="demo" pollId="p1" scope={over.scope ?? "club"} answered={over.answered ?? 12} remove={over.remove ?? vi.fn().mockResolvedValue(undefined)} />);

describe("suppression d'un sondage envoyé ou clos", () => {
  it("demande confirmation avec le nombre de réponses, sans appeler avant", () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    view({ remove, answered: 12 });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    const dialog = screen.getByRole("alertdialog", { name: "Supprimer définitivement ce sondage ?" });
    expect(within(dialog).getByText("Ses 12 réponses et son historique de relances seront effacés. Cette action est irréversible.")).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
  });

  it("une seule réponse : singulier", () => {
    view({ answered: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(screen.getByText("Ses 1 réponse et son historique de relances seront effacés. Cette action est irréversible.")).toBeTruthy();
  });

  it.each([["club"], ["team"]] as const)("supprime puis revient à la liste du scope %s avec le toast", async (scope) => {
    const remove = vi.fn().mockResolvedValue(undefined);
    view({ remove, scope });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/c/demo/sondages?scope=${scope}&deleted=1`));
  });

  it("affiche l'erreur à côté de l'action et reste sur la page", async () => {
    view({ remove: vi.fn().mockRejectedValue(new Error("boom")) });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    expect(await screen.findByText("La suppression a échoué. Réessayez dans un instant.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("Supprimer dans les actions du détail", () => {
  const results = { totals: { noResponse: 3, answered: 7 }, reminders: { used: 0, max: 3, nextAllowedAt: null, history: [] } } as never;
  it.each([
    ["envoyé, club_admin", true, true],
    ["envoyé, correspondant", false, true],
    ["clos, club_admin", true, false],
    ["clos, correspondant", false, false],
  ])("présent pour un sondage %s", async (_label, canExport, open) => {
    render(<BrowserPollActions clubId="c1" clubSlug="demo" pollId="p1" scope="team" open={open} canReopen={false} closesAt="2026-12-20T19:00:00.000Z" canExport={canExport} timezone="Europe/Paris" results={results} />);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(screen.getByText("Ses 7 réponses et son historique de relances seront effacés. Cette action est irréversible.")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    apiRemove.mockResolvedValue(undefined);
    await waitFor(() => expect(apiRemove).toHaveBeenCalledWith("c1", "p1"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/c/demo/sondages?scope=team&deleted=1"));
  });
});
