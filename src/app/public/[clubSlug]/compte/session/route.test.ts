import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_COOKIE, sealAccount } from "@/lib/account/seal";
import { DELETE } from "./route";

const SECRET = "s".repeat(40);
const sealed = () => sealAccount({ v: 1, accessToken: "a.b.c", refreshToken: "jeton-refresh", expiresAt: "2099-01-01T00:00:00.000Z" }, SECRET);
const call = (cookie: string | null, csrf = true) =>
  DELETE(new NextRequest("https://www.ball-manager.fr/public/sete/compte/session", { method: "DELETE", headers: { ...(csrf ? { "x-bm-csrf": "1" } : {}), ...(cookie ? { cookie: `${ACCOUNT_COOKIE}=${cookie}` } : {}) } }), { params: Promise.resolve({ clubSlug: "sete" }) });

beforeEach(() => vi.stubEnv("SESSION_SECRET", SECRET));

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
});
