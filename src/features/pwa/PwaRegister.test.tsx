// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PwaRegister } from "./PwaRegister";

/** Faux `navigator.serviceWorker` : `controller` est le worker qui sert la page, `null` à la première visite. */
class FakeContainer extends EventTarget {
  controller: object | null = null;
  registration = Object.assign(new EventTarget(), { waiting: null as object | null, installing: null, update: vi.fn(async () => {}) });
  register = vi.fn(async () => this.registration);
  takeControl() {
    this.controller = {};
    this.dispatchEvent(new Event("controllerchange"));
  }
}

let container: FakeContainer;
const reload = vi.fn();
const mount = async () => {
  render(<PwaRegister />);
  await act(async () => {});
};

beforeEach(() => {
  reload.mockReset();
  container = new FakeContainer();
  vi.stubEnv("NODE_ENV", "production");
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: container });
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("PwaRegister : rechargement", () => {
  it("première visite : le worker prend la main sans recharger la page (saisie en cours, affichage pas fini)", async () => {
    await mount();
    container.takeControl();
    expect(reload).not.toHaveBeenCalled();
  });

  it("mise à jour acceptée : recharge une seule fois", async () => {
    container.controller = {};
    await mount();
    container.takeControl();
    container.takeControl();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("mise à jour acceptée pendant la première visite : recharge aussi", async () => {
    await mount();
    container.takeControl();
    container.takeControl();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("propose toujours la mise à jour en attente", async () => {
    container.controller = {};
    container.registration.waiting = { postMessage: vi.fn() };
    await mount();
    expect(screen.getByRole("button", { name: "Mettre à jour" })).toBeTruthy();
  });
});
