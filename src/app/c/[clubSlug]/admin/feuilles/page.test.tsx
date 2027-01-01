// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { toCollect, tracking, issues, requireAdmin } = vi.hoisted(() => ({ toCollect: vi.fn(), tracking: vi.fn(), issues: vi.fn(), requireAdmin: vi.fn() }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubAdminContext: requireAdmin }));
vi.mock("@/lib/api/server", () => ({ api: { matchSheets: { toCollect }, emarqueTracking: { list: tracking }, issues: { list: issues } } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: () => null }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), ...(await import("@/lib/ui/navigation.fixture")).navigationMock("/feuilles") }));

const { default: MatchSheetsPage } = await import("./page");
const props = { params: Promise.resolve({ clubSlug: "club-a" }) };

beforeEach(() => {
  vi.resetAllMocks();
  tracking.mockResolvedValue([]);
  issues.mockResolvedValue({ issues: [], dismissed: [] });
});
afterEach(cleanup);

it("CA-01 : l'admin voit les matchs rendus par l'API pour son club", async () => {
  requireAdmin.mockResolvedValue({ id: "club-1" });
  toCollect.mockResolvedValue([{ matchId: "m1", season: "2026-2027", division: "U15", matchDatetime: null, homeTeam: "Club A", awayTeam: "Club B", numero: "12" }]);
  render(await MatchSheetsPage(props));
  expect(toCollect).toHaveBeenCalledWith("club-1");
  expect(screen.getByRole("listitem", { name: "Club A – Club B" })).toBeTruthy();
});

it("CA-07 : un membre non admin est arrêté avant toute lecture des matchs", async () => {
  requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"));
  await expect(MatchSheetsPage(props)).rejects.toThrow("NEXT_REDIRECT");
  expect(toCollect).not.toHaveBeenCalled();
});

it("une lecture ratée ne cache que sa vue", async () => {
  requireAdmin.mockResolvedValue({ id: "club-2" });
  tracking.mockRejectedValue(new Error("panne"));
  toCollect.mockResolvedValue([]);
  render(await MatchSheetsPage(props));
  expect(screen.getByText("Aucune feuille à récupérer")).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: "Toutes" }));
  expect(screen.getByText("L'état des feuilles n'a pas pu être lu")).toBeTruthy();
});
