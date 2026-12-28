import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ link: vi.fn(), me: vi.fn(), drop: vi.fn(), session: vi.fn(), device: vi.fn(), remove: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/api/accounts", () => ({ linkLicencie: api.link }));
vi.mock("@/lib/api/publicTables", () => ({ getPublicMe: api.me }));
vi.mock("@/lib/public-session/client", () => ({ fetchSessionTokens: api.session, dropSessionTokens: api.drop }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: api.device, removeDeviceTokens: api.remove }));
vi.mock("@/lib/account/client", () => ({ getAccountAccessToken: api.access, isAccountToken: (t: string) => t.startsWith("as:") }));
const { adoptPersonalLinks } = await import("./adopt-links");

beforeEach(() => {
  vi.resetAllMocks();
  api.access.mockResolvedValue("jwt");
  api.device.mockReturnValue([]);
  api.session.mockResolvedValue([]);
  api.me.mockImplementation(async (_slug: string, token: string) => ({ licencie: { id: `l-${token}` } }));
  api.link.mockResolvedValue({ status: "active" });
});

describe("créer son compte sur un appareil à liens personnels", () => {
  it("chaque enfant passe sur le compte, le lien en preuve ; les liens repris sont oubliés", async () => {
    api.device.mockReturnValue(["lina", "as:deja"]);
    api.session.mockResolvedValue(["lina", "noah"]);
    await adoptPersonalLinks("demo");
    expect(api.link.mock.calls).toEqual([
      ["demo", "jwt", { licencieId: "l-lina", personalLinkToken: "lina" }],
      ["demo", "jwt", { licencieId: "l-noah", personalLinkToken: "noah" }],
    ]);
    expect(api.remove).toHaveBeenCalledWith("demo", ["lina", "noah"]);
    expect(api.drop).toHaveBeenCalledWith("demo", ["lina", "noah"]);
  });

  it("un lien mort n'empêche pas les autres et reste en place", async () => {
    api.session.mockResolvedValue(["mort", "noah"]);
    api.me.mockImplementation(async (_slug: string, token: string) => {
      if (token === "mort") throw new Error("401");
      return { licencie: { id: "l-noah" } };
    });
    await adoptPersonalLinks("demo");
    expect(api.drop).toHaveBeenCalledWith("demo", ["noah"]);
  });

  it("lien révoqué ou expiré : oublié, il ne sera jamais repris", async () => {
    const { ApiError } = await import("@/lib/api/errors");
    api.session.mockResolvedValue(["perime"]);
    api.me.mockRejectedValue(new ApiError(401, "INVALID_TOKEN", "x"));
    await adoptPersonalLinks("demo");
    expect(api.link).not.toHaveBeenCalled();
    expect(api.drop).toHaveBeenCalledWith("demo", ["perime"]);
  });

  it("compte refusé (401) au rattachement : le lien, encore bon, n'est pas perdu", async () => {
    const { ApiError } = await import("@/lib/api/errors");
    api.session.mockResolvedValue(["lina"]);
    api.link.mockRejectedValue(new ApiError(401, "UNAUTHORIZED", "x"));
    expect(await adoptPersonalLinks("demo")).toEqual({ adopted: 0, left: 1 });
    expect(api.drop).not.toHaveBeenCalled();
    expect(api.remove).not.toHaveBeenCalled();
  });

  it("aucun lien, ou pas de compte ouvert : rien n'est appelé", async () => {
    await adoptPersonalLinks("demo");
    api.session.mockResolvedValue(["lina"]);
    api.access.mockResolvedValue(null);
    await adoptPersonalLinks("demo");
    expect(api.link).not.toHaveBeenCalled();
    expect(api.drop).not.toHaveBeenCalled();
  });
});
