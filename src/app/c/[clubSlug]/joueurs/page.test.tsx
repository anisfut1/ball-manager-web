// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClubRole } from "@/lib/permissions/roles";

let roles: ClubRole[] = [];
const queue = vi.fn();
const api = {
  licencies: { list: vi.fn(), importStatus: vi.fn() },
  clubs: { teams: vi.fn() },
  tables: { claimRequests: vi.fn() },
  accountLinks: { list: vi.fn(), queue: (...a: unknown[]) => queue(...a) },
};

vi.mock("@/lib/tenancy/club-context", () => ({ requireClubContext: async () => ({ id: "club-1", slug: "club-a", roles }) }));
vi.mock("@/lib/api/server", () => ({ api }));
vi.mock("@/features/licencies/LicenceImportPanel", () => ({ LicenceImportPanel: () => <div data-testid="import" /> }));
vi.mock("@/features/licencies/RosterBoard", () => ({ RosterBoard: ({ add }: { add: ReactNode }) => <div data-testid="roster">{add}</div> }));
vi.mock("@/features/licencies/AddPersonButton", () => ({ AddPersonButton: () => <div data-testid="add" /> }));

const { default: JoueursPage } = await import("./page");

beforeEach(() => {
  vi.clearAllMocks();
  api.licencies.list.mockResolvedValue([{ id: "f1" }]);
  api.licencies.importStatus.mockResolvedValue(null);
  api.clubs.teams.mockResolvedValue([]);
  api.tables.claimRequests.mockResolvedValue([]);
  api.accountLinks.list.mockResolvedValue([]);
  queue.mockResolvedValue([{ id: "l1" }, { id: "l2" }]);
});
afterEach(cleanup);

async function renderPage() {
  render(await JoueursPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));
}
const access = () => screen.queryByRole("link", { name: /demandes? à traiter|^Accès/ });

describe("page Joueurs : ce qui attend, selon le rôle", () => {
  it("administrateur : demandes, licences FBI et ajout", async () => {
    roles = ["club_admin"];
    api.tables.claimRequests.mockResolvedValue([{ id: "c1" }]);
    await renderPage();
    expect(access()!.textContent).toContain("3 demandes à traiter");
    expect(access()!.getAttribute("href")).toBe("/c/club-a/joueurs/acces");
    for (const id of ["import", "add"]) expect(screen.getByTestId(id)).toBeTruthy();
  });

  it("correspondant : seulement les demandes qu'il peut lire", async () => {
    roles = ["correspondant_club"];
    await renderPage();
    expect(access()!.textContent).toContain("2 demandes à traiter");
    for (const id of ["import", "add"]) expect(screen.queryByTestId(id)).toBeNull();
    expect(api.tables.claimRequests).not.toHaveBeenCalled();
    expect(api.licencies.importStatus).not.toHaveBeenCalled();
  });

  it.each([["coach"], ["joueur"], ["parent"], ["responsable_tables"]] as const)("%s : ni bloc ni appel à la file", async (role) => {
    roles = [role];
    await renderPage();
    expect(access()).toBeNull();
    expect(queue).not.toHaveBeenCalled();
  });

  it("une demande illisible ne cache pas la liste, et se dit", async () => {
    roles = ["club_admin"];
    queue.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(screen.getByTestId("roster")).toBeTruthy();
    expect(access()!.textContent).toContain("ne partie indisponible");
  });
});
