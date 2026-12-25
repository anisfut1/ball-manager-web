// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/features/tables/ClaimRequestsPanel", () => ({ ClaimRequestsPanel: () => <div data-testid="claims" /> }));
vi.mock("@/features/accounts/AccountLinksPanel", () => ({ AccountLinksPanel: () => <div data-testid="linked" /> }));
vi.mock("@/features/accounts/AccountLinkQueue", () => ({ AccountLinkQueue: ({ items }: { items: unknown[] | null }) => <div data-testid="queue">{items === null ? "erreur" : items.length}</div> }));
vi.mock("@/features/licencies/RosterBoard", () => ({ RosterBoard: () => <div data-testid="roster" /> }));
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
const openRequests = () => fireEvent.click(screen.getByRole("button", { name: /^Demandes à traiter/ }));

describe("page Joueurs — file des demandes de rattachement", () => {
  it.each([["club_admin"], ["correspondant_club"]] as const)("%s : le bloc est affiché en tête, avant les autres panneaux", async (role) => {
    roles = [role];
    await renderPage();
    expect(queue).toHaveBeenCalledWith("club-1");
    openRequests();
    const block = screen.getByTestId("queue");
    expect(block.textContent).toBe("2");
    for (const id of ["linked", "claims", "import", "roster"]) {
      const other = screen.queryByTestId(id);
      if (other) expect(block.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it.each([["coach"], ["joueur"], ["parent"], ["responsable_tables"]] as const)("%s : ni bloc ni appel à la file", async (role) => {
    roles = [role];
    await renderPage();
    expect(screen.queryByRole("region", { name: "Gestion des joueurs" })).toBeNull();
    expect(queue).not.toHaveBeenCalled();
  });

  it("le correspondant ne voit pas les autres panneaux d'administration", async () => {
    roles = ["correspondant_club"];
    api.accountLinks.list.mockResolvedValue([{ id: "x" }]);
    await renderPage();
    expect(screen.queryByTestId("import")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Comptes rattachés/ })).toBeNull();
    expect(api.tables.claimRequests).not.toHaveBeenCalled();
    expect(api.accountLinks.list).not.toHaveBeenCalled();
  });

  it("une erreur de la file garde le bloc (items null) et le reste de la page", async () => {
    roles = ["club_admin"];
    queue.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(screen.getByTestId("roster")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Une partie n'a pas pu être lue/ })).toBeTruthy();
    openRequests();
    expect(screen.getByTestId("queue").textContent).toBe("erreur");
  });
});
