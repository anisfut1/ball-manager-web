import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealAccount } from "@/lib/account/seal";
import { sealSession, type SessionPayload } from "@/lib/public-session/seal";

const SECRET = "s".repeat(40);
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined) }) }));

const mockServerToken = vi.fn();
vi.mock("./auth.server", () => ({ getServerAccessToken: () => mockServerToken() }));

vi.mock("./client", () => ({ apiFetch: async () => ({ isMember: true, account: null, isPending: false, clubAccess: false, isClubAdmin: false }) }));
import { getPublicVisit } from "./publicViewer";

const getPublicViewerProof = async (slug: string) => (await getPublicVisit(slug)).proof;

const HOUR = 3_600_000;
const jwt = (tag: string) => `${tag}.`.padEnd(30, "x");
function putAccount(expiresInMs: number) {
  jar.set("bm_account", sealAccount({ v: 1, accessToken: jwt("acct"), refreshToken: jwt("refresh"), expiresAt: new Date(Date.now() + expiresInMs).toISOString() }, SECRET, "1"));
}
function putSession(slug: string, tokens: string[]) {
  const now = Date.now();
  const payload: SessionPayload = { v: 1, slug, epoch: "1", firstIssuedAt: now, issuedAt: now, tokens };
  jar.set("bm_session", sealSession(payload, SECRET));
}

beforeEach(() => {
  jar.clear();
  mockServerToken.mockReset().mockResolvedValue(null);
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("SESSION_EPOCH", "1");
});

describe("getPublicVisit — preuve du visiteur pour les pages publiques", () => {
  it("sans aucune preuve : anonyme, aucun en-tête", async () => {
    expect(await getPublicViewerProof("sete")).toEqual({ accessToken: null, headers: {}, present: false });
  });

  it("session Supabase : Authorization: Bearer (accessToken)", async () => {
    mockServerToken.mockResolvedValue("supabase-jwt");
    expect(await getPublicViewerProof("sete")).toEqual({ accessToken: "supabase-jwt", headers: {}, present: true });
  });

  it("session Supabase prioritaire sur le jeton du compte bm_account", async () => {
    mockServerToken.mockResolvedValue("supabase-jwt");
    putAccount(HOUR);
    expect((await getPublicViewerProof("sete")).accessToken).toBe("supabase-jwt");
  });

  it("jeton bm_account encore valide, sans session Supabase", async () => {
    putAccount(HOUR);
    expect((await getPublicViewerProof("sete")).accessToken).toBe(jwt("acct"));
  });

  it("jeton bm_account expiré (ou dans la minute) : ignoré", async () => {
    putAccount(30_000);
    expect(await getPublicViewerProof("sete")).toMatchObject({ accessToken: null, present: false });
  });

  it("lien personnel de CE club (bm_session) : X-Personal-Link-Token, premier jeton", async () => {
    putSession("sete", ["token-aaaa-1111", "token-bbbb-2222"]);
    expect(await getPublicViewerProof("sete")).toEqual({ accessToken: null, headers: { "X-Personal-Link-Token": "token-aaaa-1111" }, present: true });
  });

  it("TOUTES les preuves disponibles sont envoyées ensemble", async () => {
    mockServerToken.mockResolvedValue("supabase-jwt");
    putSession("sete", ["token-aaaa-1111"]);
    expect(await getPublicViewerProof("sete")).toEqual({ accessToken: "supabase-jwt", headers: { "X-Personal-Link-Token": "token-aaaa-1111" }, present: true });
  });

  it("lien personnel d'un autre club : jamais envoyé", async () => {
    putSession("autre-club", ["token-aaaa-1111"]);
    expect(await getPublicViewerProof("sete")).toMatchObject({ headers: {}, present: false });
  });

  it("sans SESSION_SECRET : cookies illisibles, mais la session Supabase reste envoyée", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    putAccount(HOUR);
    putSession("sete", ["token-aaaa-1111"]);
    mockServerToken.mockResolvedValue("supabase-jwt");
    expect(await getPublicViewerProof("sete")).toEqual({ accessToken: "supabase-jwt", headers: {}, present: true });
  });
});
