// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMARQUE_STATUS } from "@/features/matches/detail/labels";

const list = vi.fn();
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A" }) }));
vi.mock("@/lib/api/server", () => ({ api: { integrations: { syncRuns: async () => [] }, matches: { list } } }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: () => null }));
vi.mock("@/features/admin/ServicesStatus", () => ({ ServicesStatus: () => null }));

const { default: SyncDashboardPage } = await import("./page");
afterEach(cleanup);

describe("Synchronisation", () => {
  it("quatre cases, puis le nombre de matchs de chaque statut e-Marque", async () => {
    list.mockResolvedValue(["imported", "imported", "parsing", "error", "not_applicable"].map((emarqueStatus) => ({ emarqueStatus })));
    render(await SyncDashboardPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
    expect(screen.getByText("Stats importées")).toBeTruthy();
    const detail = within(screen.getByRole("list", { name: "Détail par statut" }));
    const rows = detail.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toHaveLength(Object.keys(EMARQUE_STATUS).length);
    expect(rows).toEqual(expect.arrayContaining(["Importé2", "Traitement en cours1", "Erreur de traitement1", "Non concerné1", "Document découvert0"]));
  });
});
