import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/api/auth.server", () => ({ getServerAuth: async () => auth.current }));
const signOut = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: async () => ({ auth: { signOut } }) }));
const { DELETE, GET } = await import("./route");

const get = (headers: Record<string, string> = { "x-bm-csrf": "1" }) => GET(new NextRequest("https://app.example.test/api/session", { headers }));
beforeEach(() => void (auth.current = { accessToken: "acces", exp: 1, userId: "u1", email: null }));

it("rend le jeton d'accès seul, jamais mis en cache", async () => {
  const response = await get();
  expect(await response.json()).toEqual({ accessToken: "acces" });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

it("sans session : 401", async () => {
  auth.current = null;
  expect((await get()).status).toBe(401);
});

it("appel d'un autre site : refusé", async () => {
  expect((await get({})).status).toBe(403);
  expect((await get({ "x-bm-csrf": "1", origin: "https://autre.example" })).status).toBe(403);
  expect((await get({ "x-bm-csrf": "1", "sec-fetch-site": "cross-site" })).status).toBe(403);
});

it("DELETE : ferme ce navigateur seulement, et jamais à la demande d'un autre site", async () => {
  const close = (headers: Record<string, string>) => DELETE(new NextRequest("https://app.example.test/api/session", { method: "DELETE", headers }));
  expect((await close({})).status).toBe(403);
  expect(signOut).not.toHaveBeenCalled();
  expect((await close({ "x-bm-csrf": "1" })).status).toBe(204);
  expect(signOut).toHaveBeenCalledWith({ scope: "local" });
});
