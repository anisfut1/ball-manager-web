// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildClubNav } from "./nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/c/demo/admin/derogations" }));
vi.mock("./UserMenu", () => ({ UserMenu: () => null }));
vi.mock("./WorkspaceSwitcher", () => ({ WorkspaceSwitcher: () => null }));

const { NavSections } = await import("./Sidebar");

afterEach(cleanup);

/** `NavSections` sert à la fois à la barre latérale et à la feuille « Menu » mobile. */
describe("NavSections — compteur", () => {
  it("affiche le compteur dans le lien Suivi, et sur aucun autre", () => {
    render(<NavSections sections={buildClubNav("demo", ["club_admin"], { suivi: <i data-testid="badge">5</i> })} />);
    expect(screen.getAllByTestId("badge")).toHaveLength(1);
    const link = screen.getByTestId("badge").closest("a");
    expect(link?.getAttribute("href")).toBe("/c/demo/admin/issues");
    expect(link?.getAttribute("aria-current")).toBe("page");
  });
});
