import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const close = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/accounts", () => ({ closeAccountSession: close, refreshAccount: refresh }));
const { getAccountAccessToken, signOutAccount } = await import("./client");

const fetchMock = vi.fn();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("signOutAccount", () => {
  it("efface le cookie, puis ferme la session côté API avec le jeton rendu", async () => {
    fetchMock.mockResolvedValue(Response.json({ refreshToken: "jeton-1" }));
    close.mockResolvedValue(undefined);
    await signOutAccount("demo");
    expect(fetchMock).toHaveBeenCalledWith("/public/demo/compte/session", expect.objectContaining({ method: "DELETE" }));
    expect(close).toHaveBeenCalledWith("jeton-1");
  });

  it("pas de compte, réseau coupé ou API en panne : jamais d'erreur pour la personne", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ refreshToken: null }));
    await signOutAccount("demo");
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    await signOutAccount("demo");
    expect(close).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(Response.json({ refreshToken: "jeton-2" }));
    close.mockRejectedValueOnce(new Error("503"));
    await expect(signOutAccount("demo")).resolves.toBeUndefined();
  });

  it("rafraîchissement en cours : cookie effacé tout de suite, puis de nouveau, et le dernier jeton est fermé", async () => {
    let cookie: string | null = "ancien";
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "DELETE") {
        const refreshToken = cookie;
        cookie = null;
        return Response.json({ refreshToken });
      }
      if (init?.method === "POST") cookie = (JSON.parse(String(init.body)) as { refreshToken: string }).refreshToken;
      return Response.json({ refreshToken: cookie });
    });
    let release!: (session: object) => void;
    refresh.mockReturnValue(new Promise((resolve) => (release = resolve)));
    close.mockResolvedValue(undefined);

    const loading = getAccountAccessToken("demo");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
    const leaving = signOutAccount("demo");
    await vi.waitFor(() => expect(cookie).toBeNull());
    release({ accessToken: "a", refreshToken: "nouveau", expiresAt: "2099-01-01T00:00:00Z" });
    await Promise.all([loading, leaving]);
    expect(cookie).toBeNull();
    expect(close.mock.calls).toEqual([["nouveau"]]);
  });
});
