import { afterEach, describe, expect, it, vi } from "vitest";
import { loadShareLogo, logoCandidates } from "./share-logo";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]);
afterEach(() => vi.unstubAllGlobals());

describe("logo d'une image de partage", () => {
  it("le serveur ne va chercher que chez la FFBB et dans notre stockage", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const url of ["http://169.254.169.254/latest", "https://exemple.test/logo.png", "http://localhost:3000/x", "https://api.ffbb.app.pirate.test/a", "http://api.ffbb.app/a", "file:///etc/passwd", "pas une adresse"]) {
      expect([url, logoCandidates(url)]).toEqual([url, []]);
      expect(await loadShareLogo(url)).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logoCandidates("https://test-project.supabase.co/storage/logo.png")).toHaveLength(1);
  });

  it("FFBB : si le format ne se dessine pas, demande la version PNG", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("RIFFxxxxWEBP")).mockResolvedValueOnce(new Response(PNG));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadShareLogo("https://api.ffbb.app/assets/abc")).toMatch(/^data:image\/png;base64,/);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(["https://api.ffbb.app/assets/abc", "https://api.ffbb.app/assets/abc?format=png&width=300"]);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ redirect: "error" });
  });

  it("injoignable, absent, trop lourd ou téléversé : initiales ou logo, jamais d'erreur", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
    expect(await loadShareLogo("https://api.ffbb.app/assets/abc")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(PNG, { headers: { "content-length": "9000000" } })));
    expect(await loadShareLogo("https://api.ffbb.app/assets/abc")).toBeNull();
    expect(await loadShareLogo(null)).toBeNull();
    expect(await loadShareLogo("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
    expect(await loadShareLogo("data:image/svg+xml;base64,AAAA")).toBeNull();
  });
});
