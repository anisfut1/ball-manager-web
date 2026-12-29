import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { buildCsp, IMAGE_CSP, IMAGE_PATHS, originOf, securityHeaders } from "./security-headers";

const options = { supabaseUrl: "https://abcd1234.supabase.co/", apiUrl: "https://api.exemple.test:8443/v1", isDev: false };

describe("originOf", () => {
  it("réduit une URL à son origine", () => {
    expect(originOf("https://abcd1234.supabase.co/auth/v1")).toBe("https://abcd1234.supabase.co");
    expect(originOf("https://api.exemple.test:8443/v1")).toBe("https://api.exemple.test:8443");
  });

  it("ignore l'absent, l'invalide et les schémas non http(s) (jamais d'exception au build)", () => {
    expect(originOf(undefined)).toBeNull();
    expect(originOf("pas une url")).toBeNull();
    expect(originOf("javascript:alert(1)")).toBeNull();
    expect(originOf("ftp://hote.test")).toBeNull();
  });
});

describe("buildCsp", () => {
  const csp = buildCsp("abc123", options);

  it("scripts : seulement ceux qui portent le nonce, jamais 'unsafe-inline' ni 'unsafe-eval'", () => {
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic';");
    expect(csp).not.toContain("unsafe-eval");
    expect(buildCsp("n", { ...options, isDev: true })).toContain("script-src 'self' 'nonce-n' 'strict-dynamic' 'unsafe-eval';");
  });

  it("autorise Supabase et l'API uniquement en connect-src (origines exactes, sans chemin)", () => {
    expect(csp).toContain("connect-src 'self' https://abcd1234.supabase.co https://api.exemple.test:8443;");
  });

  it("verrouille les vecteurs inutilisés", () => {
    for (const d of ["frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "default-src 'self'", "font-src 'self'", "worker-src 'self'"]) expect(csp).toContain(d);
  });

  it("images : toute adresse https (logos), et le http seulement pour un Supabase local", () => {
    expect(csp).toContain("img-src 'self' data: blob: https:;");
    expect(buildCsp("n", { supabaseUrl: "http://127.0.0.1:54321" })).toContain("img-src 'self' data: blob: https: http://127.0.0.1:54321;");
  });

  it("n'a ni report-uri ni report-to (aucun collecteur : un rapport contiendrait l'URL, donc un éventuel jeton)", () => {
    expect(csp).not.toMatch(/report-(uri|to)/);
  });

  it("sans adresses : policy valide limitée à 'self'", () => {
    expect(buildCsp("n")).toContain("connect-src 'self';");
  });

  it("dédoublonne les origines et accepte des origines supplémentaires", () => {
    const withDup = buildCsp("n", { supabaseUrl: "https://a.test", apiUrl: "https://a.test/x", extraConnectOrigins: ["https://nouveau-back.test"] });
    expect(withDup).toContain("connect-src 'self' https://a.test https://nouveau-back.test;");
  });
});

describe("en-têtes fixes (next.config.ts)", () => {
  it("anti-clickjacking et compléments, sans HSTS (laissé à Vercel)", () => {
    const map = Object.fromEntries(securityHeaders().map((h) => [h.key, h.value]));
    expect(map["X-Frame-Options"]).toBe("DENY");
    expect(map["X-Content-Type-Options"]).toBe("nosniff");
    expect(map["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(map["Permissions-Policy"]).toContain("camera=()");
    expect(map).not.toHaveProperty("Strict-Transport-Security");
  });

  it("une seule règle globale, sans CSP : deux CSP sur une page se cumuleraient et bloqueraient tout", async () => {
    const all = await nextConfig.headers!();
    const rules = all.filter((r) => r.source === "/(.*)");
    expect(rules).toHaveLength(1);
    expect(rules[0]!.headers.map((h) => h.key.toLowerCase()).filter((k) => k.startsWith("content-security-policy"))).toEqual([]);
  });

  it("chemins d'image, invisibles pour proxy.ts : aucun script permis", async () => {
    const rule = (await nextConfig.headers!()).find((r) => r.source === IMAGE_PATHS);
    expect(rule!.headers).toEqual([{ key: "Content-Security-Policy", value: IMAGE_CSP }]);
    expect(IMAGE_CSP).toContain("default-src 'none'");
    expect(IMAGE_CSP).not.toContain("script-src");
  });
});
