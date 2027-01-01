// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AdminSection } from "./AdminSection";

afterEach(cleanup);

const tabsNav = (title: string) => screen.getByRole("navigation", { name: `Pages de ${title}` });
const tabs = (title: string) => within(tabsNav(title)).getAllByRole("link");
const activeTabs = (title: string) => tabs(title).filter((tab) => tab.getAttribute("aria-current") === "page").map((tab) => tab.textContent);
const isAfter = (reference: Element, element: Element) => Boolean(reference.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("AdminSection", () => {
  it("Suivi : un seul titre de niveau 1, 3 pages sœurs, le titre est la page ouverte", () => {
    render(<AdminSection clubSlug="club-a" section="suivi" active="derogations" description="Lues hier" />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Dérogations FBI"]);
    expect(screen.getByText("Lues hier")).toBeTruthy();
    expect(tabs("Suivi").map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
      ["Anomalies", "/c/club-a/admin/issues"],
      ["Dérogations", "/c/club-a/admin/derogations"],
      ["Feuilles", "/c/club-a/admin/feuilles"],
    ]);
    expect(activeTabs("Suivi")).toEqual(["Dérogations"]);
  });

  it("Réglages : Club, Équipes, Gymnases, Intégrations, Synchronisation", () => {
    render(<AdminSection clubSlug="club-a" section="reglages" active="settings" description="Identité du club" />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Club"]);
    expect(screen.getByText("Identité du club")).toBeTruthy();
    expect(tabs("Réglages").map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
      ["Club", "/c/club-a/admin/settings"],
      ["Équipes", "/c/club-a/admin/teams"],
      ["Gymnases", "/c/club-a/admin/gymnases"],
      ["Intégrations", "/c/club-a/admin/integrations"],
      ["Synchronisation", "/c/club-a/admin/sync"],
    ]);
    expect(activeTabs("Réglages")).toEqual(["Club"]);
  });

  it("affiche les badges et les actions de l'onglet après la barre d'onglets", () => {
    render(
      <AdminSection
        clubSlug="club-a"
        section="suivi"
        active="issues"
        description="SENTINELLE-DESC"
        meta={<span>SENTINELLE-META</span>}
        actions={<button type="button">SENTINELLE-ACTION</button>}
      />,
    );
    const nav = tabsNav("Suivi");
    expect(screen.getByText("SENTINELLE-DESC")).toBeTruthy();
    expect(isAfter(nav, screen.getByText("SENTINELLE-META"))).toBe(true);
    expect(isAfter(nav, screen.getByRole("button", { name: "SENTINELLE-ACTION" }))).toBe(true);
  });

  it("affiche les compteurs fournis sur leur onglet, aucun sur les autres", () => {
    render(<AdminSection clubSlug="club-a" section="suivi" active="feuilles" description="x" counts={{ issues: "3", derogations: "2" }} />);
    expect(tabs("Suivi").map((tab) => tab.textContent)).toEqual(["Anomalies3", "Dérogations2", "Feuilles"]);
  });

  it("sans meta ni actions : rien n'est rendu après la barre d'onglets", () => {
    // `meta={null}` : ce que passent les pages quand il n'y a aucun badge à montrer.
    render(<AdminSection clubSlug="club-a" section="suivi" active="issues" description="x" meta={null} />);
    expect(tabsNav("Suivi").closest("header")!.nextElementSibling).toBeNull();
  });
});
