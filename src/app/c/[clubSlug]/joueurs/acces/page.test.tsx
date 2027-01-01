// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ClubRole } from "@/lib/permissions/roles";

const { api, requireRole } = vi.hoisted(() => ({ api: { queue: vi.fn(), list: vi.fn(), claimRequests: vi.fn(), listPublicAccess: vi.fn() }, requireRole: vi.fn() }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireAnyClubRoleContext: requireRole }));
vi.mock("@/lib/api/server", () => ({ api: { accountLinks: api, tables: api } }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), ...(await import("@/lib/ui/navigation.fixture")).navigationMock("/acces") }));

const { default: AccessPage } = await import("./page");
const show = async (roles: ClubRole[]) => {
  requireRole.mockResolvedValue({ id: "c", roles });
  render(await AccessPage({ params: Promise.resolve({ clubSlug: "demo" }) }));
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const mock of [api.queue, api.list, api.claimRequests]) mock.mockResolvedValue([]);
  api.listPublicAccess.mockResolvedValue({ entries: [{ licencie: { id: "a", firstName: "Lina", lastName: "Exemple" }, accounts: ["a@exemple.test"] }, { licencie: { id: "b", firstName: "Noa", lastName: "Exemple" }, accounts: [] }], linksEndOn: null });
});
afterEach(cleanup);

it("administrateur : tout est lu, et le titre dit combien", async () => {
  await show(["club_admin"]);
  expect(requireRole).toHaveBeenCalledWith("demo", ["club_admin", "correspondant_club"]);
  expect(screen.getByText("1 personne sur 2")).toBeTruthy();
});

it("correspondant : seulement les rattachements, aucune autre lecture", async () => {
  await show(["correspondant_club"]);
  expect(api.queue).toHaveBeenCalledWith("c");
  for (const mock of [api.list, api.claimRequests, api.listPublicAccess]) expect(mock).not.toHaveBeenCalled();
});

it("autre rôle : arrêté avant toute lecture", async () => {
  requireRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
  await expect(AccessPage({ params: Promise.resolve({ clubSlug: "demo" }) })).rejects.toThrow("NEXT_REDIRECT");
  expect(api.queue).not.toHaveBeenCalled();
});
