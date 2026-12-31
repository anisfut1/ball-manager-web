// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/features/session/SignOutForm", () => ({ SignOutForm: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/session/SignOutEverywhereSheet", () => ({ SignOutEverywhereSheet: ({ open }: { open: boolean }) => (open ? <p>Confirmation</p> : null) }));
const { UserMenu } = await import("./UserMenu");
afterEach(cleanup);

const open = (licenseeHref?: string) => {
  render(<UserMenu user={{ displayName: "Camille Exemple", email: null }} clubSlugs={["demo"]} isPlatformAdmin={false} platformActive={false} licenseeHref={licenseeHref} />);
  fireEvent.click(screen.getByRole("button", { name: /Camille Exemple/ }));
  return screen.getAllByRole("menuitem").map((item) => item.textContent);
};

it("« Mon espace licencié » seulement pour qui suit une fiche", () => {
  expect(open()).toEqual(["Se déconnecter", "Se déconnecter partout"]);
  cleanup();
  expect(open("/public/demo/accueil")).toEqual(["Mon espace licencié", "Se déconnecter", "Se déconnecter partout"]);
  expect(screen.getByRole("menuitem", { name: "Mon espace licencié" }).getAttribute("href")).toBe("/public/demo/accueil");
});

it("« Se déconnecter partout » demande d'abord une confirmation", () => {
  open();
  expect(screen.queryByText("Confirmation")).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Se déconnecter partout" }));
  expect(screen.getByText("Confirmation")).toBeTruthy();
});
