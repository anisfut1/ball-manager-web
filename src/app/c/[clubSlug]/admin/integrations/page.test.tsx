// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A" }) }));
vi.mock("@/lib/api/server", () => ({ api: { integrations: { get } } }));
vi.mock("@/features/admin/TriggerFfbbSyncButton", () => ({ TriggerFfbbSyncButton: () => <button>Relancer</button> }));

const { default: IntegrationsPage } = await import("./page");

const FBI = { configured: true, connected: true, username: "CLUB01", lastLoginAt: "2026-12-25T09:00:00Z", autoImportEmarque: true, lastError: null, activeJob: null };
const show = async (fbi: object = {}) => {
  get.mockResolvedValue({ ffbb: { enabled: true, lastSyncAt: "2026-12-25T08:00:00Z", lastSyncStatus: "success" }, fbi: { ...FBI, ...fbi } });
  render(await IntegrationsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
};
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("article")!);
afterEach(cleanup);

describe("Intégrations", () => {
  it("FFBB : date exacte et résultat ; FBI : identifiant et date exacte du dernier accès", async () => {
    await show();
    expect(card("FFBB").getByText(/25\/12\/2026 09:00/)).toBeTruthy();
    expect(card("FFBB").getByText("Réussie")).toBeTruthy();
    expect(card("FBI").getByText("CLUB01")).toBeTruthy();
    expect(card("FBI").getByText(/25\/12\/2026 10:00/)).toBeTruthy();
  });

  it("carte e-Marque : automatique, désactivée, ou FBI nécessaire", async () => {
    await show();
    expect(card("e-Marque").getByText("Automatique")).toBeTruthy();
    expect(card("e-Marque").getByRole("link", { name: "Documents et traitement" }).getAttribute("href")).toBe("/c/club-a/admin/integrations/fbi");
    cleanup();
    await show({ autoImportEmarque: false });
    expect(card("e-Marque").getByText("Désactivé")).toBeTruthy();
    cleanup();
    await show({ configured: false, connected: false, username: null, lastLoginAt: null });
    expect(card("e-Marque").getByText("Nécessite FBI")).toBeTruthy();
    expect(card("e-Marque").queryByRole("link")).toBeNull();
  });
});
