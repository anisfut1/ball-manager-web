import { beforeEach, describe, expect, it, vi } from "vitest";
import { VISITOR } from "./publicViewerState";

const ctx = vi.hoisted(() => ({ clubToken: null as string | null, fetch: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("./auth.server", () => ({ getServerAccessToken: async () => ctx.clubToken }));
vi.mock("./client", () => ({ apiFetch: (...args: unknown[]) => ctx.fetch(...args) }));
const { getPublicViewer } = await import("./publicViewer");

beforeEach(() => {
  ctx.clubToken = null;
  ctx.fetch.mockReset();
});

describe("getPublicViewer", () => {
  it("aucune preuve : visiteur, sans appeler l'API", async () => {
    expect(await getPublicViewer("demo")).toEqual(VISITOR);
    expect(ctx.fetch).not.toHaveBeenCalled();
  });

  it("session de l'espace club : la réponse de l'API, telle quelle", async () => {
    ctx.clubToken = "jwt";
    const dto = { isMember: true, account: { name: "Camille", email: "c@exemple.test" }, clubAccess: true, isClubAdmin: false };
    ctx.fetch.mockResolvedValue(dto);
    expect(await getPublicViewer("demo")).toEqual(dto);
    expect(ctx.fetch).toHaveBeenCalledWith("/v1/public/clubs/demo/viewer", { accessToken: "jwt", headers: {} });
  });

  it("API en panne : inconnu, jamais « visiteur »", async () => {
    ctx.clubToken = "jwt";
    ctx.fetch.mockRejectedValue(new Error("503"));
    expect(await getPublicViewer("panne")).toBeNull();
  });
});
