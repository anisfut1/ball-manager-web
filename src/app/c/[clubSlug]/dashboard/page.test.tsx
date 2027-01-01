// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ClubRole } from "@/lib/permissions/roles";

const api = vi.hoisted(() => ({
  matches: { list: vi.fn() },
  derogations: { list: vi.fn() },
  issues: { list: vi.fn() },
  services: { status: vi.fn() },
  matchSheets: { toCollect: vi.fn() },
  emarqueTracking: { list: vi.fn() },
  accountLinks: { queue: vi.fn() },
  tables: { claimRequests: vi.fn(), list: vi.fn() },
  derogationRequests: { context: vi.fn(), list: vi.fn() },
}));
let roles: ClubRole[] = [];
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubContext: async () => ({ id: "club-1", name: "Club A", shortName: null, logoUrl: null, timezone: "Europe/Paris", roles }) }));
vi.mock("@/components/shell/session", () => ({ getShellIdentity: async () => ({ isPlatformAdmin: false }) }));
vi.mock("@/lib/api/server", () => ({ api }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh: vi.fn() }) }));

const { default: DashboardPage } = await import("./page");
const show = async () => render(await DashboardPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const spies = () => Object.values(api).flatMap((group) => Object.values(group));

beforeEach(() => {
  vi.resetAllMocks();
  const ok = { state: "ok" };
  for (const list of [api.matches.list, api.derogations.list, api.matchSheets.toCollect, api.emarqueTracking.list, api.tables.claimRequests, api.tables.list]) list.mockResolvedValue([]);
  api.issues.list.mockResolvedValue({ issues: [], dismissed: [] });
  api.services.status.mockResolvedValue({ reminders: ok, ffbb: ok, clubComputer: ok, emarque: ok });
  api.accountLinks.queue.mockResolvedValue([{ status: "pending", canDecide: true }, { status: "pending", canDecide: false }, { status: "active", canDecide: true }]);
  api.derogationRequests.context.mockResolvedValue({ canManage: true });
  api.derogationRequests.list.mockResolvedValue({ requests: [] });
});
afterEach(cleanup);

it("administrateur : à traiter, semaine, demandes, résultats ; seules ses décisions comptent", async () => {
  roles = ["club_admin"];
  await show();
  expect(headings()).toEqual(["À traiter", "Ce week-end", "Demandes de dérogation", "Derniers résultats"]);
  expect(within(screen.getByRole("region", { name: "À traiter" })).getAllByRole("link").map((l) => l.textContent)).toEqual(["1 demande d'accèsUne personne attend son espace"]);
});

it("joueur : aucune lecture réservée, aucun bloc d'administration", async () => {
  roles = ["joueur"];
  await show();
  expect(headings()).toEqual(["Ce week-end", "Derniers résultats"]);
  expect(spies().filter((spy) => spy.mock.calls.length > 0)).toEqual([api.matches.list]);
});

it("correspondant et responsable des tables : seulement ce que leur rôle ouvre", async () => {
  roles = ["correspondant_club", "responsable_tables"];
  await show();
  for (const spy of [api.issues.list, api.derogations.list, api.matchSheets.toCollect, api.tables.claimRequests, api.services.status]) expect(spy).not.toHaveBeenCalled();
  expect(api.tables.list).toHaveBeenCalled();
  expect(api.accountLinks.queue).toHaveBeenCalled();
});

it("des lectures en panne ne font pas tomber l'accueil : chacune le dit", async () => {
  roles = ["club_admin"];
  for (const spy of [api.issues.list, api.derogations.list, api.matches.list, api.derogationRequests.list]) spy.mockRejectedValue(new Error("panne"));
  await show();
  expect(screen.getByText("Une partie de la liste n'a pas pu être lue.")).toBeTruthy();
  expect(screen.getByText("Les matchs n'ont pas pu être lus.")).toBeTruthy();
  expect(screen.getByText("Les demandes de dérogation n'ont pas pu être lues.")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Réessayer" })).toHaveLength(3);
});
