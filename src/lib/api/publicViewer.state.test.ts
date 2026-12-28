import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealAccount } from "@/lib/account/seal";
import { VISITOR, type PublicViewer } from "./publicViewerState";

const SECRET = "s".repeat(40);
const ctx = vi.hoisted(() => ({ clubToken: null as string | null, cookie: undefined as string | undefined, fetch: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (name === "bm_account" && ctx.cookie ? { name, value: ctx.cookie } : undefined) }) }));
vi.mock("./auth.server", () => ({ getServerAccessToken: async () => ctx.clubToken }));
vi.mock("./client", () => ({ apiFetch: (...args: unknown[]) => ctx.fetch(...args) }));
const { getPublicVisit } = await import("./publicViewer");

const jwt = (tag: string) => `${tag}.`.padEnd(30, "x");
const licensee = (expiresInMs: number) => {
  ctx.cookie = sealAccount({ v: 1, accessToken: jwt("licencie"), refreshToken: jwt("refresh"), expiresAt: new Date(Date.now() + expiresInMs).toISOString() }, SECRET, "1");
};
const viewer = (over: Partial<PublicViewer>): PublicViewer => ({ ...VISITOR, account: { name: null, email: "c@exemple.test" }, ...over });

beforeEach(() => {
  Object.assign(ctx, { clubToken: null, cookie: undefined });
  ctx.fetch.mockReset();
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("SESSION_EPOCH", "1");
});

describe("getPublicVisit", () => {
  it("aucune preuve : visiteur, sans appeler l'API", async () => {
    expect((await getPublicVisit("demo")).viewer).toEqual(VISITOR);
    expect(ctx.fetch).not.toHaveBeenCalled();
  });

  it("session de l'espace club : la réponse de l'API, avec la même preuve que les données", async () => {
    ctx.clubToken = "jwt";
    ctx.fetch.mockResolvedValue(viewer({ isMember: true, clubAccess: true }));
    const visit = await getPublicVisit("demo");
    expect(visit.viewer).toMatchObject({ isMember: true, clubAccess: true, clubSession: true });
    expect(visit.proof.accessToken).toBe("jwt");
    expect(ctx.fetch).toHaveBeenCalledWith("/v1/public/clubs/demo/viewer", { accessToken: "jwt", headers: {} });
  });

  it("compte licencié seul : l'espace club est à ouvrir, il ne l'est pas encore", async () => {
    licensee(3_600_000);
    ctx.fetch.mockResolvedValue(viewer({ isMember: true, clubAccess: true }));
    expect((await getPublicVisit("demo")).viewer).toMatchObject({ isMember: true, clubAccess: true, clubSession: false });
  });

  it("deux comptes ouverts : celui qui est membre de ce club l'emporte, pour l'en-tête et pour les données", async () => {
    ctx.clubToken = "plateforme";
    licensee(3_600_000);
    ctx.fetch.mockImplementation(async (_path: string, init: { accessToken: string }) => viewer({ isMember: init.accessToken === jwt("licencie") }));
    const visit = await getPublicVisit("demo");
    expect([visit.viewer?.isMember, visit.proof.accessToken]).toEqual([true, jwt("licencie")]);
  });

  it("API en panne, ou compte à renouveler par le navigateur : inconnu, jamais « visiteur »", async () => {
    ctx.clubToken = "jwt";
    ctx.fetch.mockRejectedValue(new Error("503"));
    expect((await getPublicVisit("demo")).viewer).toBeNull();
    ctx.clubToken = null;
    licensee(-1);
    expect(await getPublicVisit("demo")).toMatchObject({ viewer: null, proof: { present: false } });
  });
});
