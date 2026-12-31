// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SignOutForm } from "./SignOutForm";
import { onSignOutElsewhere } from "./sign-out-channel";

const calls = vi.hoisted(() => ({ order: [] as string[], fail: false }));
vi.mock("@/lib/api/auth.browser", () => ({ closeBrowserSession: vi.fn(async () => void calls.order.push("session club")) }));
vi.mock("@/lib/account/client", () => ({
  signOutAccount: vi.fn(async (slug: string) => {
    if (calls.fail) throw new Error("réseau");
    calls.order.push(`compte:${slug}`);
  }),
}));
vi.mock("@/lib/public-session/client", () => ({ dropSessionTokens: vi.fn(async (slug: string) => void calls.order.push(`liens:${slug}`)) }));

beforeEach(() => {
  Object.assign(calls, { order: [], fail: false });
  vi.stubGlobal("location", { assign: (path: string) => void calls.order.push(`page ${path}`) });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const submit = (slugs: string[]) => {
  render(
    <SignOutForm clubSlugs={slugs}>
      <button type="submit">Se déconnecter</button>
    </SignOutForm>,
  );
  fireEvent.click(screen.getByRole("button"));
};

it("espace club : ferme le compte licencié, les liens de chaque club, puis la session du club", async () => {
  submit(["demo", "autre"]);
  await waitFor(() => expect(calls.order).toContain("page /login"));
  expect(calls.order.slice(-2)).toEqual(["session club", "page /login"]);
  expect(calls.order.slice(0, -2).sort()).toEqual(["compte:demo", "liens:autre", "liens:demo"]);
});

it("espace licencié injoignable : l'espace club est quand même fermé", async () => {
  calls.fail = true;
  submit([]);
  await waitFor(() => expect(calls.order).toEqual(["session club", "page /login"]));
});

it("les AUTRES onglets sont prévenus, pas celui-ci", async () => {
  const here = vi.fn();
  const other = new Promise((resolve) => (new BroadcastChannel("bm-sign-out").onmessage = resolve));
  const stop = onSignOutElsewhere(here);
  submit(["demo"]);
  await other;
  // Les autres onglets se rechargent : la session doit déjà être fermée.
  expect(calls.order).toContain("session club");
  expect(here).not.toHaveBeenCalled();
  new BroadcastChannel("bm-sign-out").postMessage("un-autre-onglet");
  await waitFor(() => expect(here).toHaveBeenCalledTimes(1));
  stop();
});
