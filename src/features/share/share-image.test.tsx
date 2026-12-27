// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { clubImage, matchImage, teamImage } from "./share-image";
import { shareResponse } from "./share-response";

const club = { name: "Club Démo", logoUrl: null, accentColor: "#1f7a3f" };
const isPng = async (response: Response) => Buffer.from(await response.arrayBuffer()).subarray(1, 4).toString() === "PNG";
afterEach(() => vi.restoreAllMocks());

describe("image de partage", () => {
  it("PNG léger, gardé en cache", async () => {
    const response = await shareResponse(() => clubImage(club));
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("s-maxage=900");
    expect(await isPng(response)).toBe(true);
  });

  it("équipe avec son bilan, match à venir, joué et reporté", async () => {
    const side = (name: string, isClub: boolean) => ({ name, isClub, logoUrl: null });
    const match = { home: side("Club Démo", true), away: side("Mauguio", false), context: "U13 (F)", score: null, center: "14:00", day: "Samedi 9 janvier", venue: "Gymnase Clavel", title: "", description: "" };
    expect(await isPng(await teamImage(club, { name: "U13 (F)", record: [{ count: 8, word: "victoires" }, { count: 0, word: "défaite" }], form: ["win", "loss", "draw"] }))).toBe(true);
    expect(await isPng(await teamImage(club, { name: "U9", record: [], form: [] }))).toBe(true);
    for (const over of [{}, { score: { home: 98, away: 102 }, venue: null }, { score: { home: 0, away: 0 } }, { center: "Reporté" }]) expect(await isPng(await matchImage(club, { ...match, ...over }))).toBe(true);
  });

  it("logo abîmé : la marque Ball Manager à la place, l'image existe quand même", async () => {
    expect(await isPng(await clubImage({ ...club, logoUrl: "data:image/png;base64,AAAA" }))).toBe(true);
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
