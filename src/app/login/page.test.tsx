// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: async () => ({ id: "u1", email: null }) }));
vi.mock("@/features/auth/LoginForm", () => ({ LoginForm: () => <p>Formulaire</p> }));
vi.mock("@/components/brand/StoreBadges", () => ({ StoreBadges: () => null }));
const { default: LoginPage } = await import("./page");
afterEach(cleanup);
const open = (query: Record<string, string>) => LoginPage({ searchParams: Promise.resolve(query) });

it("déjà connecté : la page demandée", async () => {
  await expect(open({ redirectTo: "/c/demo/matchs" })).rejects.toThrow("REDIRECT /c/demo/matchs");
});

it("session fermée depuis un autre appareil : le formulaire, pas une boucle de redirections", async () => {
  render(await open({ session: "fermee" }));
  expect(screen.getByText(/Votre session est fermée/)).toBeTruthy();
  expect(screen.getByText("Formulaire")).toBeTruthy();
  // Licencié ou parent sans compte, dirigeant : chacun sait quoi faire.
  expect(screen.getByRole("link", { name: "Trouver mon club" }).getAttribute("href")).toBe("/#clubs");
  expect(screen.getByText(/Dirigeant : demandez à l'administrateur/)).toBeTruthy();
});
