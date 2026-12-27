// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { clubImage } from "./share-image";
import { SHARE_CACHE, shareResponse } from "./share-response";

const club = { name: "Club Démo", logoUrl: null, accentColor: "#1f7a3f" };
const isPng = async (response: Response) => Buffer.from(await response.arrayBuffer()).subarray(1, 4).toString() === "PNG";
afterEach(() => vi.restoreAllMocks());

describe("image de partage", () => {
  it("PNG léger, gardé en cache", async () => {
    const response = await shareResponse(() => clubImage(club, "Matchs, résultats et classements", SHARE_CACHE));
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("s-maxage=900");
    expect(await isPng(response)).toBe(true);
  });

  it("logo abîmé : les initiales à la place, l'image existe quand même", async () => {
    expect(await isPng(await clubImage({ ...club, logoUrl: "data:image/png;base64,AAAA" }, "Résultats", {}))).toBe(true);
  });

  it("club inconnu : 404 ; API en panne : 503 sans cache, et l'erreur est journalisée", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await shareResponse(() => Promise.reject(new ApiError(404, "NOT_FOUND", "Club introuvable")))).status).toBe(404);
    expect(log).not.toHaveBeenCalled();
    const down = await shareResponse(() => Promise.reject(new Error("panne")));
    expect([down.status, down.headers.get("cache-control")]).toEqual([503, "no-store"]);
    expect(log).toHaveBeenCalledTimes(1);
  });
});
