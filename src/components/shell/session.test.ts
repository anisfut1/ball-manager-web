import { beforeEach, expect, it, vi } from "vitest";

const me = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api/server", () => ({ api: { me } }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: async () => ({ id: "u1", email: "camille@exemple.test" }) }));
const { getShellIdentity, licenseeHref } = await import("./session");

const base = { id: "u1", email: null, displayName: "Camille", isPlatformAdmin: false };
beforeEach(() => void me.mockReset());

it("« Mon espace licencié » : fiches validées seulement", async () => {
  me.mockResolvedValue({ ...base, licenseeClubs: [{ slug: "a", status: "pending" }, { slug: "b", status: "active" }] });
  expect((await getShellIdentity()).licenseeSlugs).toEqual(["b"]);
});

it("API d'avant ce champ, ou en panne : pas d'entrée, et la page s'affiche", async () => {
  me.mockResolvedValueOnce(base);
  expect((await getShellIdentity()).licenseeSlugs).toEqual([]);
  me.mockRejectedValueOnce(new Error("panne"));
  expect(await getShellIdentity()).toMatchObject({ user: { displayName: "camille@exemple.test" }, licenseeSlugs: [] });
});

it("ouvre le club affiché, sinon le premier où une fiche est suivie", () => {
  expect(licenseeHref({ licenseeSlugs: ["a", "b"] }, "b")).toBe("/public/b/accueil");
  expect(licenseeHref({ licenseeSlugs: ["a", "b"] }, "c")).toBe("/public/a/accueil");
  expect(licenseeHref({ licenseeSlugs: [] }, "a")).toBeUndefined();
});
