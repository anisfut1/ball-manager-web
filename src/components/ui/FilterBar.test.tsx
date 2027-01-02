// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FilterBar } from "./FilterBar";

let host: HTMLDivElement;
let root: Root;
const trigger = () => host.querySelector<HTMLButtonElement>("[aria-haspopup=dialog]")!;
const panel = () => host.querySelector("[data-filter-panel]");

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() =>
    root.render(
      <>
        <FilterBar label="Toutes les équipes" resetHref={null}>
          {(close) => <button onClick={close}>Voir</button>}
        </FilterBar>
        <a href="#suite">Suite</a>
      </>,
    ),
  );
  act(() => trigger().click());
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("« Voir » ferme le panneau et rend le focus au bouton", () => {
  expect(document.activeElement?.textContent).toBe("Voir");
  act(() => (document.activeElement as HTMLElement).click());
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(trigger());
});

it("sortir du panneau au clavier le ferme", () => {
  act(() => host.querySelector<HTMLElement>("a[href='#suite']")!.focus());
  expect(panel()).toBeNull();
});
