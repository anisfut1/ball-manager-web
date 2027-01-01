// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = { derogations: { list: vi.fn() } };
const { checkAllDerogations, refresh } = vi.hoisted(() => ({ checkAllDerogations: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: { checkAllDerogations } } }));

vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A" }) }));
vi.mock("@/lib/api/server", () => ({ api }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: ({ clubId, of }: { clubId: string; of: string }) => <i>{`${clubId}:${of}`}</i> }));
vi.mock("@/features/admin/DerogationsList", () => ({ DerogationsList: ({ action, notice }: { action: ReactNode; notice: ReactNode }) => (
    <div data-testid="derogations">
      {action}
      {notice}
    </div>
  ) }));

import { ApiError } from "@/lib/api/client";

const { default: DerogationsPage } = await import("./page");

beforeEach(() => {
  vi.clearAllMocks();
  api.derogations.list.mockResolvedValue([]);
});
afterEach(cleanup);

describe("page Dérogations FBI — onglet de Suivi", () => {
  it("affiche son titre, l'onglet actif, et garde l'action de la page", async () => {
    render(await DerogationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Dérogations FBI"]);
    const tabs = within(screen.getByRole("navigation", { name: "Pages de Suivi" }));
    expect(tabs.getByRole("link", { name: /^Dérogations/ }).getAttribute("aria-current")).toBe("page");
    expect(tabs.getAllByRole("link").map((tab) => tab.textContent)).toEqual(["Anomaliesclub-1:issues", "Dérogationsclub-1:derogations", "Feuillesclub-1:sheets"]);
    expect(screen.getByRole("button", { name: "Vérifier sur FBI" })).toBeTruthy();
    expect(api.derogations.list).toHaveBeenCalledWith("club-1");
    expect(screen.getByTestId("derogations")).toBeTruthy();
  });

  it("dit quand FBI a été lu pour la dernière fois, rien si jamais", async () => {
    api.derogations.list.mockResolvedValue([{ checkedAt: "2026-12-24T09:00:00Z" }, { checkedAt: "2026-12-25T09:00:00Z" }]);
    render(await DerogationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
    expect(screen.getByText("Lues sur FBI le 25 décembre à 10:00")).toBeTruthy();
    cleanup();
    api.derogations.list.mockResolvedValue([]);
    render(await DerogationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
    expect(screen.queryByText(/Lues sur FBI/)).toBeNull();
  });

  it("« Vérifier sur FBI » vérifie : résultat direct, demande en file, ou refus", async () => {
    const press = async () => {
      render(await DerogationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
      fireEvent.click(screen.getByRole("button", { name: "Vérifier sur FBI" }));
    };
    checkAllDerogations.mockResolvedValue({ derogationsFound: 3, matched: 1, unmatched: 2 });
    await press();
    expect((await screen.findByText("3 dérogations trouvées sur FBI, 1 rattachée à un match.")).closest("[role=status]")).toBeTruthy();
    expect(checkAllDerogations).toHaveBeenCalledWith("club-1");
    expect(refresh).toHaveBeenCalled();
    cleanup();
    checkAllDerogations.mockRejectedValue(new ApiError(409, "FBI_QUEUED_FOR_LOCAL_WORKER", "Demande enregistrée."));
    await press();
    expect((await screen.findByText("Demande enregistrée.")).closest("[role=status]")).toBeTruthy();
    cleanup();
    checkAllDerogations.mockRejectedValue(new ApiError(502, "FBI", "FBI ne répond pas."));
    await press();
    expect((await screen.findByText("FBI ne répond pas.")).closest("[role=alert]")).toBeTruthy();
  });
});
