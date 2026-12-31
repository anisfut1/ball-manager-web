import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("NEXT_PUBLIC_CLUB_MANAGER_API_URL", "https://api.example.test");
const { browserApi } = await import("./browserClient");
const { getBrowserAccessToken } = await import("./auth.browser");

const assign = vi.fn();
let session: (() => Response)[];
let api: (() => Response)[];
let sent: (string | null)[];
const json = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const token = (accessToken: string) => json({ accessToken });
const refused = json({ error: { code: "UNAUTHORIZED", message: "x" } }, 401);

beforeEach(() => {
  [session, api, sent] = [[], [], []];
  assign.mockReset();
  vi.stubGlobal("window", { location: { assign } });
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    if (String(input) === "/api/session") return session.shift()!();
    sent.push(new Headers(init.headers).get("authorization"));
    return api.shift()!();
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("appels de l'espace club depuis la page", () => {
  it("jeton demandé au site", async () => {
    session = [token("a")];
    api = [json({ id: "u1" })];
    await browserApi.me();
    expect(sent).toEqual(["Bearer a"]);
  });

  it("jeton refusé : redemandé une fois, puis l'appel est rejoué", async () => {
    session = [token("a"), token("b")];
    api = [refused, json({ id: "u1" })];
    await browserApi.me();
    expect(sent).toEqual(["Bearer a", "Bearer b"]);
    expect(assign).not.toHaveBeenCalled();
  });

  it("refusé deux fois, ou plus de session : page de connexion qui ne renvoie pas ici", async () => {
    session = [token("a"), token("a")];
    api = [refused, refused];
    await expect(browserApi.me()).rejects.toThrow();
    session = [token("a"), json({}, 401)];
    api = [refused];
    await expect(browserApi.me()).rejects.toThrow();
    expect(assign.mock.calls).toEqual([["/login?session=fermee"], ["/login?session=fermee"]]);
  });

  it("site injoignable : une erreur, jamais une déconnexion", async () => {
    session = [json({}, 502)];
    await expect(browserApi.me()).rejects.toThrow("Service temporairement indisponible.");
    session = [
      () => {
        throw new TypeError("réseau");
      },
    ];
    await expect(browserApi.me()).rejects.toThrow("Service temporairement indisponible.");
    expect(assign).not.toHaveBeenCalled();
  });

  it("demandes simultanées : une seule lecture ; ensuite, rien n'est gardé", async () => {
    session = [token("a"), token("autre compte")];
    expect(await Promise.all([getBrowserAccessToken(), getBrowserAccessToken()])).toEqual(["a", "a"]);
    expect(await getBrowserAccessToken()).toBe("autre compte");
  });
});
