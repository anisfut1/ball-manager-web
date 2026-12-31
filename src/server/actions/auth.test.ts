import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_COOKIE, sealAccount } from "@/lib/account/seal";

const SECRET = "s".repeat(40);
const ctx = vi.hoisted(() => ({ cookie: undefined as string | undefined, set: vi.fn(), setSession: vi.fn(), getSession: vi.fn(), signIn: vi.fn(), signOut: vi.fn(async () => ({ error: null })) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (ctx.cookie ? { value: ctx.cookie } : undefined), set: ctx.set }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`vers ${to}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: async () => ({ auth: { signInWithPassword: ctx.signIn, setSession: ctx.setSession, getSession: ctx.getSession, admin: { signOut: ctx.signOut } } }) }));
const { openClubSpaceAction, signInAction } = await import("./auth");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("SESSION_EPOCH", "1");
  ctx.cookie = sealAccount({ v: 1, accessToken: "acces", refreshToken: "renouvellement", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET, "1");
  ctx.setSession.mockResolvedValue({ error: null });
  ctx.getSession.mockResolvedValue({ data: { session: null } });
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

  const jwt = (sessionId: string) => `e.${Buffer.from(JSON.stringify({ session_id: sessionId })).toString("base64url")}.s`;

  it("un autre compte était ouvert dans l'espace club : fermé seulement une fois le nouveau en place", async () => {
    ctx.getSession.mockResolvedValue({ data: { session: { access_token: jwt("autre") } } });
    await expect(openClubSpaceAction("demo")).rejects.toThrow("vers /c/demo/dashboard");
    expect(ctx.signOut).toHaveBeenCalledWith(jwt("autre"), "local");
    expect(ctx.setSession.mock.invocationCallOrder[0]!).toBeLessThan(ctx.signOut.mock.invocationCallOrder[0]!);
    ctx.signOut.mockClear();
    ctx.setSession.mockResolvedValue({ error: { message: "panne" } });
    await expect(openClubSpaceAction("demo")).rejects.toThrow("vers /login");
    expect(ctx.signOut).not.toHaveBeenCalled();
  });

  it("même session des deux côtés : surtout pas fermée", async () => {
    ctx.cookie = sealAccount({ v: 1, accessToken: jwt("meme"), refreshToken: "renouvellement", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET, "1");
    ctx.getSession.mockResolvedValue({ data: { session: { access_token: jwt("meme") } } });
    await expect(openClubSpaceAction("demo")).rejects.toThrow("vers /c/demo/dashboard");
    expect(ctx.signOut).not.toHaveBeenCalled();
  });
});

describe("connexion par /login", () => {
  const signIn = (redirectTo: string) => {
    const form = new FormData();
    for (const [name, value] of Object.entries({ email: "camille@exemple.test", password: "motdepasse1", redirectTo })) form.set(name, value);
    return signInAction({ error: null }, form);
  };

  it("oublie la session de licencié restée sur ce navigateur, même invisible d'ici", async () => {
    ctx.cookie = undefined;
    ctx.signIn.mockResolvedValue({ error: null });
    await expect(signIn("/c/demo/matchs")).rejects.toThrow("vers /c/demo/matchs");
    expect(ctx.set).toHaveBeenCalledWith(ACCOUNT_COOKIE, "", expect.objectContaining({ path: "/public", maxAge: 0 }));
  });

  it("mot de passe faux : rien n'est oublié", async () => {
    ctx.signIn.mockResolvedValue({ error: { message: "non" } });
    expect(await signIn("/")).toEqual({ error: "Email ou mot de passe incorrect" });
    expect(ctx.set).not.toHaveBeenCalled();
  });
});
