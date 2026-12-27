import { afterEach, describe, expect, it, vi } from "vitest";
import { loadShareLogo, logoSource } from "./share-logo";

const ID = "55bb35db-0000-4000-8000-000000000001";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]);
afterEach(() => vi.unstubAllGlobals());

describe("logo d'une image de partage", () => {
  it("le serveur ne va chercher que dans notre API et notre stockage", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const url of ["http://169.254.169.254/latest", "https://exemple.test/logo.png", "http://localhost:3000/x", "https://api.ffbb.app.pirate.test/a", `http://api.ffbb.app/assets/${ID}`, "https://api.ffbb.app/items/configuration", `https://api.ffbb.app/assets/${ID}/../x`, "file:///etc/passwd", "pas une adresse"]) {
      expect([url, logoSource(url)]).toEqual([url, null]);
      expect(await loadShareLogo(url)).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logoSource("https://test-project.supabase.co/storage/logo.png")).toBe("https://test-project.supabase.co/storage/logo.png");
  });

  it("logo de la FFBB : demandé à notre API, jamais à la FFBB", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(PNG));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadShareLogo(`https://api.ffbb.app/assets/${ID}`)).toMatch(/^data:image\/png;base64,/);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([`https://api.test.example.com/v1/public/logos/${ID}`]);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ redirect: "error" });
  });

  it("injoignable, absent, trop lourd ou téléversé : `null` ou le logo, jamais d'erreur", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
    expect(await loadShareLogo(`https://api.ffbb.app/assets/${ID}`)).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(PNG, { headers: { "content-length": "9000000" } })));
    expect(await loadShareLogo(`https://api.ffbb.app/assets/${ID}`)).toBeNull();
    expect(await loadShareLogo(null)).toBeNull();
    expect(await loadShareLogo("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
    expect(await loadShareLogo("data:image/svg+xml;base64,AAAA")).toBeNull();
  });
});
