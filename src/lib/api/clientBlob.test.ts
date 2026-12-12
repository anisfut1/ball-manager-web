import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetchBlob, ApiError, ApiUnreachableError } from "./client";

describe("apiFetchBlob", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renvoie le corps en Blob et transmet le jeton en Authorization: Bearer", async () => {
    fetchMock.mockResolvedValue(new Response("a,b\n1,2\n", { status: 200, headers: { "Content-Type": "text/csv" } }));

    const blob = await apiFetchBlob("/v1/export.csv", { accessToken: "jwt-de-test" });

    expect(await blob.text()).toBe("a,b\n1,2\n");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://api.test.example.com/v1/export.csv");
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer jwt-de-test");
  });

  it("lève une ApiError avec code et détails sur une réponse non 2xx", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { code: "POLL_EXPORT_ADMIN_ONLY", message: "Réservé", details: { a: 1 } } }), { status: 403 }));

    const error = await apiFetchBlob("/v1/export.csv").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: "POLL_EXPORT_ADMIN_ONLY", details: { a: 1 } });
  });

  it("lève ApiUnreachableError quand le réseau est coupé", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(apiFetchBlob("/v1/export.csv")).rejects.toBeInstanceOf(ApiUnreachableError);
  });
});
