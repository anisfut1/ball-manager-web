import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_COOKIE, sealAccount } from "@/lib/account/seal";

const SECRET = "s".repeat(40);
const ctx = vi.hoisted(() => ({ cookie: undefined as string | undefined, set: vi.fn(), setSession: vi.fn(), signOut: vi.fn(async () => ({ error: null })) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (ctx.cookie ? { value: ctx.cookie } : undefined), set: ctx.set }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`vers ${to}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: async () => ({ auth: { setSession: ctx.setSession, signOut: ctx.signOut } }) }));
const { openClubSpaceAction } = await import("./auth");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("SESSION_EPOCH", "1");
  ctx.cookie = sealAccount({ v: 1, accessToken: "acces", refreshToken: "renouvellement", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET, "1");
  ctx.setSession.mockResolvedValue({ error: null });
});

describe("ouvrir l'espace club depuis l'espace licencié", () => {
  it("la session est déplacée, jamais copiée", async () => {
    await expect(openClubSpaceAction("demo")).rejects.toThrow("vers /c/demo/dashboard");
    expect(ctx.setSession).toHaveBeenCalledWith({ access_token: "acces", refresh_token: "renouvellement" });
    expect(ctx.set).toHaveBeenCalledWith(ACCOUNT_COOKIE, "", expect.objectContaining({ path: "/public", maxAge: 0 }));
  });

  it("session refusée : page de connexion avec retour, et l'espace licencié reste ouvert", async () => {
    ctx.setSession.mockResolvedValue({ error: { message: "expirée" } });
    await expect(openClubSpaceAction("demo")).rejects.toThrow("vers /login?redirectTo=%2Fc%2Fdemo%2Fdashboard");
    expect(ctx.set).not.toHaveBeenCalled();
  });
});
