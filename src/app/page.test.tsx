// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ clubs: [] as unknown[], licenseeClubs: [] as unknown[], platform: false, me: vi.fn(), user: { id: "u1" } as unknown, home: null as string | null, publicClubs: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: async () => data.user }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api/publicTables", () => ({ listPublicClubs: data.publicClubs }));
vi.mock("@/features/public/known-visitor", () => ({ knownHomeClub: async () => data.home }));
vi.mock("@/features/landing/Landing", () => ({ Landing: ({ clubs }: { clubs: { slug: string }[] }) => <p>Accueil public : {clubs.map((club) => club.slug).join(",")}</p> }));
vi.mock("@/lib/auth/platform", () => ({ isPlatformAdmin: async () => data.platform }));
vi.mock("@/lib/tenancy/club-context", () => ({ listUserClubs: async () => data.clubs }));
vi.mock("@/lib/api/server", () => ({ api: { me: data.me } }));
vi.mock("@/features/session/SignOutForm", () => ({ SignOutForm: () => null }));
const { default: HomePage } = await import("./page");
const { ConnectedHome } = await import("./connected-home");

const club = (slug: string) => ({ id: slug, slug, name: `Club ${slug}`, logoUrl: null, accentColor: null });
const followed = (slug: string, status = "active") => ({ slug, name: `Club ${slug}`, logoUrl: null, status });

beforeEach(() => {
  Object.assign(data, { clubs: [], licenseeClubs: [], platform: false, user: { id: "u1" }, home: null });
  data.publicClubs.mockReset().mockResolvedValue([]);
  data.me.mockReset().mockImplementation(async () => ({ licenseeClubs: data.licenseeClubs }));
});
afterEach(cleanup);

describe("racine du site, une fois connecté", () => {
  it("licencié ou parent d'un seul club : son accueil, même si le club n'a pas encore validé", async () => {
    data.licenseeClubs = [followed("demo")];
    await expect(ConnectedHome()).rejects.toThrow("REDIRECT /public/demo/accueil");
    data.licenseeClubs = [followed("demo", "pending")];
    await expect(ConnectedHome()).rejects.toThrow("REDIRECT /public/demo/accueil");
  });

  it("fiches dans plusieurs clubs : choix, avec l'état de chacun", async () => {
    data.licenseeClubs = [followed("a"), followed("b", "pending")];
    render(await ConnectedHome());
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/public/a/accueil", "/public/b/accueil"]);
    expect(screen.getByText("En attente de validation du club")).toBeTruthy();
  });

  it("espace club : comme avant, sans même lire les fiches suivies", async () => {
    data.licenseeClubs = [followed("autre")];
    data.clubs = [club("demo")];
    await expect(ConnectedHome()).rejects.toThrow("REDIRECT /c/demo/dashboard");
    data.clubs = [club("a"), club("b")];
    render(await ConnectedHome());
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/c/a/dashboard", "/c/b/dashboard"]);
    data.platform = true;
    await expect(ConnectedHome()).rejects.toThrow("REDIRECT /platform/clubs");
    expect(data.me).not.toHaveBeenCalled();
  });

  it("ni club ni fiche : le chemin est expliqué", async () => {
    render(await ConnectedHome());
    expect(screen.getByText(/retrouvez votre fiche depuis la page publique de votre club/)).toBeTruthy();
  });

  it("API en panne : une erreur, jamais « Aucun club »", async () => {
    data.me.mockRejectedValue(new Error("panne"));
    await expect(ConnectedHome()).rejects.toThrow("panne");
  });
});

describe("racine du site, sans être connecté", () => {
  beforeEach(() => void (data.user = null));

  it("page d'accueil avec les clubs par ordre alphabétique, jamais celui de démonstration ; aucun appel réservé", async () => {
    data.publicClubs.mockResolvedValue([followed("b"), followed("club-demo"), followed("a")]);
    render(await HomePage());
    expect(screen.getByText("Accueil public : a,b")).toBeTruthy();
    expect(data.me).not.toHaveBeenCalled();
  });

  it("licencié déjà reconnu sur ce navigateur : l'accueil de son club", async () => {
    data.home = "demo";
    data.publicClubs.mockResolvedValue([followed("demo")]);
    await expect(HomePage()).rejects.toThrow("REDIRECT /public/demo/accueil");
  });

  it("son club n'existe plus, ou l'API ne répond pas : la page d'accueil, pas « Page introuvable » sans fin", async () => {
    data.home = "ancien";
    data.publicClubs.mockResolvedValueOnce([followed("a")]);
    render(await HomePage());
    expect(screen.getByText("Accueil public : a")).toBeTruthy();
    data.publicClubs.mockRejectedValueOnce(new Error("panne"));
    await expect(HomePage()).resolves.toBeTruthy();
  });

  it("n'attend pas une API lente plus de 2,5 secondes", async () => {
    await HomePage();
    expect(data.publicClubs).toHaveBeenCalledWith({ timeoutMs: 2500 });
  });

  it("API en panne : la page s'affiche, sans la liste", async () => {
    data.publicClubs.mockRejectedValue(new Error("panne"));
    render(await HomePage());
    expect(screen.getByText(/Accueil public :/)).toBeTruthy();
  });
});
