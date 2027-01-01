// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ pause: vi.fn(), list: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A", shortName: null, timezone: "Europe/Paris", logoUrl: null, accentColor: null }) }));
vi.mock("@/lib/api/server", () => ({ api: { reminderPause: { get: api.pause }, licencies: { list: api.list }, tables: { listPublicAccess: api.access } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: () => null }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), ...(await import("@/lib/ui/navigation.fixture")).navigationMock("/reglages") }));

const { default: ClubSettingsPage } = await import("./page");
const show = async (ouvrir?: string) => render(await ClubSettingsPage({ params: Promise.resolve({ clubSlug: "club-a" }), searchParams: Promise.resolve({ ouvrir }) }));
const person = (over: object) => ({ active: true, publicAdmin: false, publicCoordinator: false, publicCoach: false, ...over });

beforeEach(() => {
  api.pause.mockResolvedValue(null);
  api.list.mockResolvedValue([person({ publicAdmin: true, publicCoach: true }), person({ publicCoach: true }), person({ active: false, publicCoach: true })]);
  api.access.mockResolvedValue({ entries: [{ accounts: ["a"] }, { accounts: [] }], linksEndOn: null });
});
afterEach(cleanup);

it("compte les rôles des personnes actives et les accès ; « ?ouvrir=pause » ouvre le panneau", async () => {
  await show("pause");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Club");
  expect(screen.getByText("1 administrateur, 0 coordinateur, 2 coachs")).toBeTruthy();
  expect(screen.getByText("1 personne sur 2 a son espace")).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Mettre les rappels en pause ?" })).toBeTruthy();
});

it("chaque lecture en panne n'enlève que sa phrase", async () => {
  for (const mock of Object.values(api)) mock.mockRejectedValue(new Error("500"));
  await show();
  expect(screen.getByText("Pause des rappels indisponible")).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Nom et fuseau horaire/ })).toBeTruthy();
  expect(screen.getByRole("link", { name: /^Accès/ })).toBeTruthy();
});
