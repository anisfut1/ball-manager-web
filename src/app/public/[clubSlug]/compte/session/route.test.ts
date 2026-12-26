import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_COOKIE, openAccount, sealAccount } from "@/lib/account/seal";
import { DELETE } from "./route";

const SECRET = "s".repeat(40);
const sealed = (epoch = "1") => sealAccount({ v: 1, accessToken: "a.b.c", refreshToken: "jeton-refresh", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET, epoch);
const call = (cookie: string | null, csrf = true) =>
  DELETE(new NextRequest("https://www.ball-manager.fr/public/sete/compte/session", { method: "DELETE", headers: { ...(csrf ? { "x-bm-csrf": "1" } : {}), ...(cookie ? { cookie: `${ACCOUNT_COOKIE}=${cookie}` } : {}) } }), { params: Promise.resolve({ clubSlug: "sete" }) });

beforeEach(() => {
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
