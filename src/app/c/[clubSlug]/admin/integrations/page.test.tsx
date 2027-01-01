// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { redirect } from "next/navigation";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), runs: vi.fn(), status: vi.fn(), tracking: vi.fn() }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "c1", name: "Club Démo", timezone: "Europe/Paris" }) }));
vi.mock("@/lib/api/server", () => ({ api: { integrations: { get: api.get, syncRuns: api.runs }, services: { status: api.status }, emarqueTracking: { list: api.tracking } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: () => null }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh: vi.fn() }) }));

const { default: ConnectionsPage } = await import("./page");
const page = () => ConnectionsPage({ params: Promise.resolve({ clubSlug: "demo" }) });

beforeEach(() => {
  const ok = { state: "ok", lastAt: new Date().toISOString(), pending: 0, waiting: 0, resumeOn: null };
  api.get.mockResolvedValue({ ffbb: { enabled: true, lastSyncAt: null, lastSyncStatus: null }, fbi: { configured: true, connected: true, autoImportEmarque: true, lastLoginAt: null, activeJob: null } });
  api.status.mockResolvedValue({ reminders: ok, ffbb: ok, clubComputer: ok, emarque: ok });
  api.tracking.mockResolvedValue([]);
  api.runs.mockResolvedValue([]);
});
afterEach(cleanup);

it("cinq services sur une page, quatre pages de réglages", async () => {
  render(await page());
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Connexions");
  expect(within(screen.getByRole("list", { name: "Services" })).getAllByText("En marche")).toHaveLength(5);
  expect(within(screen.getByRole("navigation", { name: "Pages de Réglages" })).getAllByRole("link").map((l) => l.textContent)).toEqual(["Club", "Équipes", "Gymnases", "Connexions"]);
});

it("une lecture en panne ne fait pas tomber la page ; une session expirée mène à la connexion", async () => {
  for (const mock of [api.status, api.tracking, api.runs]) mock.mockRejectedValue(new Error("500"));
  render(await page());
  expect(screen.getByText("Une partie de l'état est indisponible")).toBeTruthy();
  expect(screen.getByRole("link", { name: /^FBI/ })).toBeTruthy();
  api.status.mockImplementation(async () => redirect("/login"));
  await expect(page()).rejects.toThrow("NEXT_REDIRECT");
});
