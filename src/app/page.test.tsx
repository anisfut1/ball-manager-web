// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ clubs: [] as unknown[], licenseeClubs: [] as unknown[], platform: false, me: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ id: "u1", email: null }) }));
vi.mock("@/lib/auth/platform", () => ({ isPlatformAdmin: async () => data.platform }));
vi.mock("@/lib/tenancy/club-context", () => ({ listUserClubs: async () => data.clubs }));
vi.mock("@/lib/api/server", () => ({ api: { me: data.me } }));
vi.mock("@/features/session/SignOutForm", () => ({ SignOutForm: () => null }));
const { default: HomePage } = await import("./page");

const club = (slug: string) => ({ id: slug, slug, name: `Club ${slug}`, logoUrl: null, accentColor: null });
const followed = (slug: string, status = "active") => ({ slug, name: `Club ${slug}`, logoUrl: null, status });

beforeEach(() => {
  Object.assign(data, { clubs: [], licenseeClubs: [], platform: false });
  data.me.mockReset().mockImplementation(async () => ({ licenseeClubs: data.licenseeClubs }));
});
afterEach(cleanup);

describe("racine du site, une fois connecté", () => {
  it("licencié ou parent d'un seul club : son accueil, même si le club n'a pas encore validé", async () => {
    data.licenseeClubs = [followed("demo")];
    await expect(HomePage()).rejects.toThrow("REDIRECT /public/demo/accueil");
    data.licenseeClubs = [followed("demo", "pending")];
    await expect(HomePage()).rejects.toThrow("REDIRECT /public/demo/accueil");
  });

  it("fiches dans plusieurs clubs : choix, avec l'état de chacun", async () => {
    data.licenseeClubs = [followed("a"), followed("b", "pending")];
    render(await HomePage());
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/public/a/accueil", "/public/b/accueil"]);
    expect(screen.getByText("En attente de validation du club")).toBeTruthy();
  });

  it("espace club : comme avant, sans même lire les fiches suivies", async () => {
    data.licenseeClubs = [followed("autre")];
    data.clubs = [club("demo")];
    await expect(HomePage()).rejects.toThrow("REDIRECT /c/demo/dashboard");
    data.clubs = [club("a"), club("b")];
    render(await HomePage());
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/c/a/dashboard", "/c/b/dashboard"]);
    data.platform = true;
    await expect(HomePage()).rejects.toThrow("REDIRECT /platform/clubs");
    expect(data.me).not.toHaveBeenCalled();
  });

  it("ni club ni fiche : le chemin est expliqué", async () => {
    render(await HomePage());
    expect(screen.getByText(/retrouvez votre fiche depuis la page publique de votre club/)).toBeTruthy();
  });

  it("API en panne : une erreur, jamais « Aucun club »", async () => {
    data.me.mockRejectedValue(new Error("panne"));
    await expect(HomePage()).rejects.toThrow("panne");
  });
});
