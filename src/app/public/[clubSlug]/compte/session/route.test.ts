import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_COOKIE, openAccount, sealAccount } from "@/lib/account/seal";
const club = vi.hoisted(() => ({ auth: null as { accessToken: string; exp: number } | null }));
vi.mock("@/lib/api/auth.server", () => ({ getServerAuth: async () => club.auth }));
const { DELETE, GET, POST } = await import("./route");

const SECRET = "s".repeat(40);
const sealed = (epoch = "1") => sealAccount({ v: 1, accessToken: "a.b.c", refreshToken: "jeton-refresh", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET, epoch);
const call = (cookie: string | null, csrf = true) =>
  DELETE(new NextRequest("https://www.ball-manager.fr/public/sete/compte/session", { method: "DELETE", headers: { ...(csrf ? { "x-bm-csrf": "1" } : {}), ...(cookie ? { cookie: `${ACCOUNT_COOKIE}=${cookie}` } : {}) } }), { params: Promise.resolve({ clubSlug: "sete" }) });

beforeEach(() => {
  club.auth = null;
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("SESSION_EPOCH", "1");
});

describe("DELETE /public/{slug}/compte/session", () => {
  it("efface le cookie et rend le jeton à fermer côté API, jamais mis en cache", async () => {
    const res = await call(sealed());
    expect(await res.json()).toEqual({ refreshToken: "jeton-refresh" });
    expect(res.headers.getSetCookie().find((c) => c.startsWith(`${ACCOUNT_COOKIE}=`))).toMatch(/Max-Age=0/);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("sans compte : rien à fermer ; requête d'un autre site : refusée, sans jeton", async () => {
    expect(await (await call(null)).json()).toEqual({ refreshToken: null });
    const refused = await call(sealed(), false);
    expect(refused.status).toBe(403);
    expect(JSON.stringify(await refused.json())).not.toContain("jeton-refresh");
  });

  it("révocation globale : un compte d'une époque passée est refusé, un ancien cookie sans époque compte comme « 1 »", async () => {
    vi.stubEnv("SESSION_EPOCH", "2");
    expect(await (await call(sealed("1"))).json()).toEqual({ refreshToken: null });
    expect(await (await call(sealed("2"))).json()).toEqual({ refreshToken: "jeton-refresh" });
    expect(openAccount(sealAccount({ v: 1, accessToken: "a", refreshToken: "r", expiresAt: "x" }, SECRET, undefined as unknown as string), SECRET, "1")?.refreshToken).toBe("r");
  });
});

describe("GET /public/{slug}/compte/session : une seule connexion (plan 34)", () => {
  const read = (cookie: string | null, csrf = true) =>
    GET(new NextRequest("https://www.ball-manager.fr/public/sete/compte/session", { headers: { ...(csrf ? { "x-bm-csrf": "1" } : {}), ...(cookie ? { cookie: `${ACCOUNT_COOKIE}=${cookie}` } : {}) } }), { params: Promise.resolve({ clubSlug: "sete" }) });

  it("connecté à l'espace club : même session ici, sans jamais rendre de jeton de rafraîchissement", async () => {
    club.auth = { accessToken: "jeton-club", exp: 4_070_908_800 };
    const res = await read(null);
    expect(await res.json()).toEqual({ accessToken: "jeton-club", expiresAt: "2099-01-01T00:00:00.000Z", source: "club" });
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("compte licencié ouvert : il garde la priorité", async () => {
    club.auth = { accessToken: "jeton-club", exp: 4_070_908_800 };
    expect(await (await read(sealed())).json()).toMatchObject({ accessToken: "a.b.c" });
  });

  it("version d'essai sans SESSION_SECRET : la session du club sert quand même", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    club.auth = { accessToken: "jeton-club", exp: 4_070_908_800 };
    expect(await (await read(null)).json()).toMatchObject({ accessToken: "jeton-club", source: "club" });
    club.auth = null;
    expect((await read(null)).status).toBe(401);
  });

  it("renouvellement arrivé après une déconnexion ou l'ouverture de l'espace club : aucune copie recréée", async () => {
    const jwt = "x".repeat(30);
    const save = (cookie: string | null) =>
      POST(new NextRequest("https://www.ball-manager.fr/public/sete/compte/session", { method: "POST", headers: { "x-bm-csrf": "1", ...(cookie ? { cookie: `${ACCOUNT_COOKIE}=${cookie}` } : {}) }, body: JSON.stringify({ accessToken: jwt, refreshToken: jwt, expiresAt: "2099-01-01T00:00:00Z", renewal: true }) }), { params: Promise.resolve({ clubSlug: "sete" }) });
    const late = await save(null);
    expect([late.status, late.headers.getSetCookie()]).toEqual([409, []]);
    expect((await save(sealed())).status).toBe(200);
  });

  it("personne : 401 ; requête d'un autre site : refusée, sans jeton", async () => {
    expect((await read(null)).status).toBe(401);
    club.auth = { accessToken: "jeton-club", exp: 4_070_908_800 };
    const refused = await read(null, false);
    expect(refused.status).toBe(403);
    expect(JSON.stringify(await refused.json())).not.toContain("jeton-club");
  });
});
