import { fireEvent, screen } from "@testing-library/react";
import { expect } from "vitest";

/** Imbrications interdites par le modèle de contenu HTML (aide de test). */
const FORBIDDEN = ["p div", "p p", "span div", "button div", "button p", "button a", "button button", "a a", "a button"];

export function expectValidHtmlNesting(container: ParentNode): void {
  const found = FORBIDDEN.filter((selector) => container.querySelector(selector));
  expect(found, "imbrications HTML invalides").toEqual([]);
}

/** Vérifie menus fermés, puis chaque menu d'itinéraire ouvert (et le referme). */
export function expectValidHtmlNestingWithMenus(container: ParentNode, menus: number): void {
  expectValidHtmlNesting(container);
  const triggers = screen.getAllByRole("button", { name: /^Itinéraire vers / });
  expect(triggers).toHaveLength(menus);
  for (const trigger of triggers) {
    fireEvent.click(trigger);
    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
    expectValidHtmlNesting(container);
    fireEvent.click(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
  }
}
