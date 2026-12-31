// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimatedLogo } from "./AnimatedLogo";

let frames: FrameRequestCallback[];
let now: number;
const reduced = { matches: false };
beforeEach(() => {
  [frames, now, reduced.matches] = [[], 100, false];
  sessionStorage.clear();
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
    cleanup();
    render(<AnimatedLogo />);
    expect(finished()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Rejouer l'animation du logo" }));
    expect(finished()).toBe(false);
  });

  it("mouvement réduit demandé : logo terminé tout de suite, même en le touchant", () => {
    reduced.matches = true;
    render(<AnimatedLogo />);
    fireEvent.click(screen.getByRole("button"));
    expect(finished()).toBe(true);
    expect(frames).toHaveLength(0);
  });

  it("page lente, logo déjà affiché : on ne l'efface pas pour le rejouer", () => {
    now = 8000;
    render(<AnimatedLogo />);
    expect(finished()).toBe(true);
  });
});
