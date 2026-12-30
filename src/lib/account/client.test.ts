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

describe("session de l'espace club reprise dans l'espace licencié (plan 34)", () => {
  const CLUB = { accessToken: "jeton-club", expiresAt: "2099-01-01T00:00:00Z", source: "club" };

  it("jeton refusé par l'API : elle n'est pas reprise aussitôt ; après une vraie connexion ou déconnexion, elle l'est", async () => {
    const { setIgnoreClubSession, forgetCachedAccount } = await import("./client");
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => Response.json(init?.method ? { refreshToken: null } : CLUB));
    forgetCachedAccount();
    setIgnoreClubSession(true);
    expect(await getAccountAccessToken("demo")).toBeNull();
    setIgnoreClubSession(false);
    expect(await getAccountAccessToken("demo")).toBe("jeton-club");
    // Se déconnecter puis se reconnecter SANS recharger la page : rien ne doit rester bloqué.
    await signOutAccount("demo");
    expect(await getAccountAccessToken("demo")).toBe("jeton-club");
    forgetCachedAccount();
  });

  it("panne ou absence de session : on sait faire la différence", async () => {
    const { accountSessionFailure, forgetCachedAccount } = await import("./client");
    const { ApiError } = await import("@/lib/api/errors");
    forgetCachedAccount();
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 401 }));
    expect([await getAccountAccessToken("demo"), accountSessionFailure()]).toEqual([null, null]);
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    expect([await getAccountAccessToken("demo"), accountSessionFailure()]).toEqual([null, "unknown"]);
    fetchMock.mockResolvedValueOnce(Response.json({ refreshToken: "r" }));
    refresh.mockRejectedValueOnce(new ApiError(503, "X", "panne"));
    expect([await getAccountAccessToken("demo"), accountSessionFailure()]).toEqual([null, "session"]);
  });

  it("compte licencié refusé par l'API : la session du club prend le relais, une seule fois", async () => {
    const { ApiError } = await import("@/lib/api/errors");
    const { storeAccountSession, forgetCachedAccount } = await import("./client");
    fetchMock.mockResolvedValue(Response.json({ ok: true }));
    await storeAccountSession("demo", { accessToken: "x", refreshToken: "y", expiresAt: "2099-01-01T00:00:00Z" } as never);
    forgetCachedAccount();
    let cookie = true;
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "DELETE") cookie = false;
      return Response.json(cookie ? { refreshToken: "perime" } : CLUB);
    });
    refresh.mockRejectedValue(new ApiError(401, "SESSION_EXPIRED", "expirée"));
    expect(await getAccountAccessToken("demo")).toBe("jeton-club");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("session fermée ailleurs pendant le renouvellement (409) : le jeton neuf n'est pas gardé", async () => {
    const { forgetCachedAccount } = await import("./client");
    forgetCachedAccount();
    let open = true;
    refresh.mockResolvedValue({ accessToken: "neuf", refreshToken: "r2", expiresAt: "2099-01-01T00:00:00Z" });
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") return open ? Response.json({ refreshToken: "r1" }) : Response.json({}, { status: 401 });
      open = false;
      return Response.json({ error: "SESSION_CLOSED" }, { status: 409 });
    });
    expect(await getAccountAccessToken("demo")).toBeNull();
    expect(await getAccountAccessToken("demo")).toBeNull();
  });

  it("panne au renouvellement : erreur de service, jamais un faux 401 qui déconnecterait", async () => {
    const { forgetCachedAccount, setAccountClubSlug } = await import("./client");
    const { accountAccessFor } = await import("@/lib/api/publicTokenTransport");
    const { ApiError, ApiUnreachableError } = await import("@/lib/api/errors");
    forgetCachedAccount();
    setAccountClubSlug("demo");
    fetchMock.mockImplementation(async () => Response.json({ refreshToken: "r" }));
    refresh.mockRejectedValueOnce(new ApiError(503, "X", "panne"));
    await expect(accountAccessFor(["as:l1"])).rejects.toBeInstanceOf(ApiUnreachableError);
    fetchMock.mockImplementation(async () => Response.json({}, { status: 401 }));
    await expect(accountAccessFor(["as:l1"])).rejects.toMatchObject({ status: 401 });
  });
});
