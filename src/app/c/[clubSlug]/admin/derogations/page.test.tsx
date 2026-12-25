// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = { derogations: { list: vi.fn() } };

vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A" }) }));
vi.mock("@/lib/api/server", () => ({ api }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: ({ clubId, of }: { clubId: string; of: string }) => <i>{`${clubId}:${of}`}</i> }));
vi.mock("@/features/admin/DerogationsList", () => ({ DerogationsList: () => <div data-testid="derogations" /> }));

const { default: DerogationsPage } = await import("./page");

beforeEach(() => {
  vi.clearAllMocks();
  api.derogations.list.mockResolvedValue([]);
});
afterEach(cleanup);

describe("page Dérogations FBI — onglet de Suivi", () => {
  it("affiche le titre Suivi, l'onglet actif, et garde la description et l'action de la page", async () => {
    render(await DerogationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Suivi"]);
    const tabs = within(screen.getByRole("navigation", { name: "Onglets de Suivi" }));
    expect(tabs.getByRole("link", { name: /^Dérogations FBI/ }).getAttribute("aria-current")).toBe("page");
    expect(tabs.getAllByRole("link").map((tab) => tab.textContent)).toEqual(["Anomaliesclub-1:issues", "Dérogations FBIclub-1:derogations", "Synchronisationclub-1:services", "Stats"]);
    expect(screen.getByText(/jamais annulable depuis cet outil/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Vérifier sur FBI" }).getAttribute("href")).toBe("/c/club-a/admin/integrations/fbi");
    expect(api.derogations.list).toHaveBeenCalledWith("club-1");
    expect(screen.getByTestId("derogations")).toBeTruthy();
  });
});
