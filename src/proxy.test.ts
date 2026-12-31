import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getClaims = vi.fn();
const getUser = vi.fn();
type Cookies = { setAll(cookies: { name: string; value: string; options: object }[]): void };
let cookies: Cookies;
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((_url: string, _key: string, options: { cookies: Cookies }) => {
    cookies = options.cookies;
    return { auth: { getClaims, getUser } };
  }),
}));

import { config, proxy } from "./proxy";
import { IMAGE_PATHS } from "./config/security-headers";
import { PUBLIC_PATHS } from "./config/site";

function request(path: string) {
  return new NextRequest(`https://app.example.test${path}`);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("proxy (garde d'authentification)", () => {
  it("redirige un visiteur non connecté vers /login en conservant la destination", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "no session" } });

    const response = await proxy(request("/c/sete/dashboard"));

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("redirectTo")).toBe("/c/sete/dashboard");
  });

  it("garde aussi la requête dans la destination (PDF Réservation salle ouvert depuis l'app)", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "no session" } });
    const response = await proxy(request("/c/sete/matchs/reservation-salle?mois=2026-12&pdf=1"));
    expect(new URL(response.headers.get("location")!).searchParams.get("redirectTo")).toBe("/c/sete/matchs/reservation-salle?mois=2026-12&pdf=1");
  });

  it("laisse passer un utilisateur dont le JWT est valide", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });

    const response = await proxy(request("/c/sete/dashboard"));

    expect(response.headers.get("location")).toBeNull();
  });

  it("laisse passer les routes publiques sans session", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "no session" } });

    for (const path of ["/login", "/public/sete/matchs"]) {
      const response = await proxy(request(path));
      expect(response.headers.get("location")).toBeNull();
    }
  });

  it("/ s'ouvre sans session, et lui seul : toute autre adresse privée redirige encore", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "no session" } });
    expect((await proxy(request("/"))).headers.get("location")).toBeNull();
    expect((await proxy(request("/?utm_source=x"))).headers.get("location")).toBeNull();
    for (const path of ["/c", "/c/sete", "/platform/clubs", "/index", "/nimporte"]) expect((await proxy(request(path))).headers.get("location"), path).toContain("/login");
  });

  it("une seule vérification d'auth par requête, sans getUser() direct", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });

    await proxy(request("/c/sete/matchs"));

    expect(getClaims).toHaveBeenCalledTimes(1);
    expect(getUser).not.toHaveBeenCalled();
  });

  it("session renouvelée : la page reçoit la nouvelle, pas l'ancienne qu'elle renouvellerait encore", async () => {
    getClaims.mockImplementation(async () => {
      cookies.setAll([{ name: "sb-session", value: "nouvelle", options: { path: "/" } }]);
      return { data: { claims: { sub: "user-1" } }, error: null };
    });
    const response = await proxy(new NextRequest("https://app.example.test/c/sete/dashboard", { headers: { cookie: "sb-session=ancienne" } }));
    expect(response.headers.get("x-middleware-request-cookie")).toBe("sb-session=nouvelle");
    expect(response.cookies.get("sb-session")?.value).toBe("nouvelle");
    expect(response.headers.get("content-security-policy")).toContain("nonce-");
  });

  it("/suppression-compte est publique, une route privée le reste", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "no session" } });

    expect((await proxy(request("/suppression-compte"))).headers.get("location")).toBeNull();
    expect((await proxy(request("/c/sete/dashboard"))).headers.get("location")).toContain("/login");
  });

  it("PUBLIC_PATHS : liste fermée", () => {
    expect(PUBLIC_PATHS).toEqual(["/login", "/public", "/bienvenue", "/mot-de-passe-oublie", "/.well-known", "/api/aasa", "/api/session", "/confidentialite", "/support", "/suppression-compte", "/robots.txt", "/sitemap.xml"]);
  });
});

describe("proxy (scripts étrangers bloqués)", () => {
  const nonceOf = (value: string | null) => /'nonce-([^']+)'/.exec(value ?? "")?.[1];
  beforeEach(() => getClaims.mockResolvedValue({ data: null, error: null }));
  afterEach(() => vi.unstubAllEnvs());

  it("un nonce neuf par requête, transmis à Next et au navigateur, avec les adresses du site", async () => {
    const first = await proxy(request("/login"));
    const second = await proxy(request("/login"));
    const csp = first.headers.get("content-security-policy");
    expect(nonceOf(csp)).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(csp);
    expect(nonceOf(second.headers.get("content-security-policy"))).not.toBe(nonceOf(csp));
    expect(csp).toContain("connect-src 'self' https://test-project.supabase.co https://api.test.example.com;");
  });

  it("ignore une politique envoyée par le visiteur", async () => {
    const forged = new NextRequest("https://app.example.test/login", { headers: { "content-security-policy": "script-src 'nonce-pirate'", "content-security-policy-report-only": "script-src 'nonce-pirate'" } });
    const response = await proxy(forged);
    expect(JSON.stringify([...response.headers])).not.toContain("pirate");
  });

  it("les images laissées de côté par le proxy sont exactement celles que next.config.ts couvre", () => {
    const extensions = (pattern: string) => /\(([a-z|?:]*svg[a-z|]*)\)/.exec(pattern)?.[1]?.replace("?:", "");
    expect(extensions(config.matcher[0]!)).toBe("svg|png|jpg|jpeg|gif|webp");
    expect(extensions(IMAGE_PATHS)).toBe(extensions(config.matcher[0]!));
  });

  it("CSP_REPORT_ONLY=1 : simple observation, toujours avec le nonce", async () => {
    vi.stubEnv("CSP_REPORT_ONLY", "1");
    const response = await proxy(request("/login"));
    expect(response.headers.get("content-security-policy")).toBeNull();
    expect(nonceOf(response.headers.get("content-security-policy-report-only"))).toBeTruthy();
    expect(response.headers.get("x-middleware-request-content-security-policy-report-only")).toBeTruthy();
  });
});
