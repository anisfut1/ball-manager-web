// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AdminSection } from "./AdminSection";

afterEach(cleanup);

const tabsNav = (title: string) => screen.getByRole("navigation", { name: `Onglets de ${title}` });
const tabs = (title: string) => within(tabsNav(title)).getAllByRole("link");
const activeTabs = (title: string) => tabs(title).filter((tab) => tab.getAttribute("aria-current") === "page").map((tab) => tab.textContent);
const isAfter = (reference: Element, element: Element) => Boolean(reference.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("AdminSection", () => {
  it("Suivi : un seul titre de niveau 1, 5 onglets dans l'ordre, seul l'onglet courant est actif", () => {
    render(<AdminSection clubSlug="club-a" section="suivi" active="derogations" />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Suivi"]);
    expect(screen.getByText("Ce qui demande votre attention et l'état des échanges avec la FFBB et FBI")).toBeTruthy();
    expect(tabs("Suivi").map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
      ["Anomalies", "/c/club-a/admin/issues"],
      ["Dérogations FBI", "/c/club-a/admin/derogations"],
      ["Synchronisation", "/c/club-a/admin/sync"],
      ["Feuilles à récupérer", "/c/club-a/admin/feuilles"],
      ["Stats", "/c/club-a/admin/stats"],
    ]);
    expect(activeTabs("Suivi")).toEqual(["Dérogations FBI"]);
  });

  it("Réglages : Club, Équipes, Gymnases, Intégrations", () => {
    render(<AdminSection clubSlug="club-a" section="reglages" active="settings" />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Réglages"]);
    expect(screen.getByText("Tout ce qui se configure pour le club, au même endroit")).toBeTruthy();
    expect(tabs("Réglages").map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
      ["Club", "/c/club-a/admin/settings"],
      ["Équipes", "/c/club-a/admin/teams"],
      ["Gymnases", "/c/club-a/admin/gymnases"],
      ["Intégrations", "/c/club-a/admin/integrations"],
    ]);
    expect(activeTabs("Réglages")).toEqual(["Club"]);
  });

  it("affiche la description, les badges et les actions de l'onglet après la barre d'onglets", () => {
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
    expect(isAfter(nav, screen.getByText("SENTINELLE-DESC"))).toBe(true);
    expect(isAfter(nav, screen.getByText("SENTINELLE-META"))).toBe(true);
    expect(isAfter(nav, screen.getByRole("button", { name: "SENTINELLE-ACTION" }))).toBe(true);
  });

  it("affiche les compteurs fournis sur leur onglet, aucun sur les autres", () => {
    render(<AdminSection clubSlug="club-a" section="suivi" active="sync" counts={{ issues: "3", derogations: "2" }} />);
    expect(tabs("Suivi").map((tab) => tab.textContent)).toEqual(["Anomalies3", "Dérogations FBI2", "Synchronisation", "Feuilles à récupérer", "Stats"]);
  });

  it("sans description, meta ni actions : rien n'est rendu après la barre d'onglets", () => {
    // `meta={null}` : ce que passent les pages quand il n'y a aucun badge à montrer.
    render(<AdminSection clubSlug="club-a" section="suivi" active="issues" meta={null} />);
    expect(tabsNav("Suivi").nextElementSibling).toBeNull();
  });
});
