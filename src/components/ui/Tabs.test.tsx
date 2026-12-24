// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TabsNav } from "./Tabs";

const LABELS = ["Un", "Deux", "Trois", "Quatre"];
const items = (active: string) => LABELS.map((label) => ({ href: `/${label}`, label, active: label === active }));

/** Barre de 200 px, onglets de 100 px : jsdom ne calcule aucune mise en page. */
beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.tagName !== "A") return new DOMRect(0, 0, 200, 44);
    const list = this.closest("ul")!;
    return new DOMRect(LABELS.indexOf(this.textContent ?? "") * 100 - list.scrollLeft, 0, 100, 44);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TabsNav", () => {
  it("affiche le trait sous l'onglet actif dès le premier rendu", () => {
    const { container } = render(<TabsNav label="Onglets" items={items("Deux")} />);
    expect(container.querySelector<HTMLElement>(".tab-indicator")?.style.getPropertyValue("--ind-x")).toBe("112px");
  });

  it("fait défiler la barre jusqu'à l'onglet actif s'il est hors de l'écran", () => {
    const { rerender } = render(<TabsNav label="Onglets" items={items("Quatre")} />);
    const list = screen.getByRole("list");
    expect(list.scrollLeft).toBe(200);
    rerender(<TabsNav label="Onglets" items={items("Un")} />);
    expect(list.scrollLeft).toBe(0);
  });

  it("ne bouge pas si l'onglet actif est déjà visible", () => {
    render(<TabsNav label="Onglets" items={items("Deux")} />);
    expect(screen.getByRole("list").scrollLeft).toBe(0);
  });
});
