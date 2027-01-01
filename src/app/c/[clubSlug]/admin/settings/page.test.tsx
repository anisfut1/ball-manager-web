// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tenancy/club-context", () => ({
  requireClubAdminContext: async () => ({ id: "club-1", slug: "club-a", name: "Club A", shortName: null, timezone: "Europe/Paris", logoUrl: null, accentColor: null }),
}));
vi.mock("@/features/admin/ClubSettingsForm", () => ({ ClubSettingsForm: () => <div data-testid="identity" /> }));
vi.mock("@/features/admin/ClubAppearanceForm", () => ({ ClubAppearanceForm: () => <div data-testid="appearance" /> }));
vi.mock("@/features/admin/ReminderPausePanel", () => ({ ReminderPausePanel: () => <div data-testid="pause" /> }));

vi.mock("@/features/admin/SuiviCount", () => ({ SuiviCount: () => null }));

const { default: ClubSettingsPage } = await import("./page");

afterEach(cleanup);

describe("page Réglages — onglet Club", () => {
  it("garde les formulaires et la pause des rappels, puis propose les raccourcis « Membres et accès »", async () => {
    render(await ClubSettingsPage({ params: Promise.resolve({ clubSlug: "club-a" }) }));

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Club"]);
    expect(screen.getByRole("link", { name: "Club" }).getAttribute("aria-current")).toBe("page");

    const heading = screen.getByRole("heading", { level: 2, name: "Membres et accès" });
    for (const form of ["identity", "appearance", "pause"]) {
      expect(screen.getByTestId(form).compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const links = within(heading.closest("section")!).getAllByRole("link");
    expect(links.map((link) => [link.querySelector(".font-medium")?.textContent, link.getAttribute("href")])).toEqual([
      ["Rôles des membres", "/c/club-a/joueurs"],
      ["Accès publics", "/c/club-a/tables/public-access"],
      ["Connexion FBI", "/c/club-a/admin/integrations/fbi"],
      ["Espace public", "/public/club-a/matchs"],
    ]);
  });
});
