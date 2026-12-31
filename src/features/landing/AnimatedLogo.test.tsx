// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimatedLogo } from "./AnimatedLogo";

let frames: FrameRequestCallback[];
let now: number;
const reduced = { matches: false, addEventListener: () => undefined, removeEventListener: () => undefined };
const style = { opacity: "0" };
beforeEach(() => {
  [frames, now, reduced.matches] = [[], 100, false];
  style.opacity = "0";
  sessionStorage.clear();
  const computed = window.getComputedStyle.bind(window);
  vi.stubGlobal("getComputedStyle", (element: Element) => (element.tagName === "svg" ? style : computed(element)));
  vi.stubGlobal("matchMedia", () => reduced);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => void (frames = []));
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const tick = (seconds: number) => act(() => frames.splice(0).forEach((frame) => frame((now += seconds * 1000))));
/** Opacité des traits définitifs : 1 quand le logo est terminé. */
const finished = () => document.querySelector('[data-part="lines"]')!.getAttribute("opacity") === "1";

describe("logo animé de la page d'accueil", () => {
  it("se joue à l'arrivée et s'arrête sur le logo terminé", () => {
    render(<AnimatedLogo />);
    expect(finished()).toBe(false);
    tick(1);
    expect(finished()).toBe(false);
    tick(4);
    expect(finished()).toBe(true);
    expect(frames).toHaveLength(0);
  });

  it("une seule fois par visite, rejoué quand on le touche", () => {
    render(<AnimatedLogo />);
    tick(5);
    cleanup();
    render(<AnimatedLogo />);
    expect(finished()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Rejouer l'animation du logo" }));
    expect(finished()).toBe(false);
  });

  it("montée deux fois de suite (mode strict) : l'animation part quand même", () => {
    render(<StrictMode><AnimatedLogo /></StrictMode>);
    expect(finished()).toBe(false);
    expect(frames).toHaveLength(1);
  });

  it("mouvement réduit demandé : logo terminé tout de suite, et pas de bouton qui ne ferait rien", () => {
    reduced.matches = true;
    render(<AnimatedLogo />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(finished()).toBe(true);
    expect(frames).toHaveLength(0);
  });

  it("page lente, logo déjà affiché : on ne l'efface pas pour le rejouer", () => {
    style.opacity = "1";
    render(<AnimatedLogo />);
    expect(finished()).toBe(true);
  });
});
