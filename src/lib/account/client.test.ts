import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const close = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/accounts", () => ({ closeAccountSession: close, refreshAccount: vi.fn() }));
const { signOutAccount } = await import("./client");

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
});
