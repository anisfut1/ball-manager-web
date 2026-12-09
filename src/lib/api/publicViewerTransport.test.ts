import { beforeEach, describe, expect, it, vi } from "vitest";

const mockApiFetch = vi.fn();
vi.mock("./client", async () => {
  const actual = await vi.importActual<typeof import("./client")>("./client");
  return { ...actual, apiFetch: (...args: unknown[]) => mockApiFetch(...args) };
});

import { getPublicMatch, getPublicPlayer, listPublicMatches } from "./publicMatches";
import { getPublicClub, getTableLeaderboard } from "./publicTables";
import type { PublicViewerProof } from "./publicViewerProof";

const proof: PublicViewerProof = { accessToken: "jwt-1", headers: { "X-Personal-Link-Token": "token-aaaa-1111" }, present: true };
const ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  mockApiFetch.mockReset().mockResolvedValue({ matches: [], pagination: { limit: 200, offset: 0, total: 0 }, entries: [] });
});

const init = (call = 0) => mockApiFetch.mock.calls[call]![1] as { accessToken?: string | null; headers?: Record<string, string> } | undefined;

describe.each([
  ["fiche joueur", (p?: PublicViewerProof) => getPublicPlayer("sete", ID, p)],
  ["détail de match", (p?: PublicViewerProof) => getPublicMatch("sete", ID, p)],
  ["classement", (p?: PublicViewerProof) => getTableLeaderboard("sete", p)],
])("%s", (_name, call) => {
  it("avec preuve : Authorization (accessToken) et X-Personal-Link-Token", async () => {
    await call(proof);
    expect(init()?.accessToken).toBe("jwt-1");
    expect(init()?.headers).toEqual({ "X-Personal-Link-Token": "token-aaaa-1111" });
  });

  it("sans preuve : aucun accessToken ni en-tête", async () => {
    await call();
    expect(init()?.accessToken ?? null).toBeNull();
    expect(Object.keys(init()?.headers ?? {})).toHaveLength(0);
    await call({ accessToken: null, headers: {}, present: false });
    expect(init(1)?.accessToken ?? null).toBeNull();
  });
});

describe("sentinelle : les autres appels publics restent inchangés", () => {
  it("getPublicClub et listPublicMatches n'envoient ni jeton ni en-tête", async () => {
    await getPublicClub("sete");
    await listPublicMatches("sete");
    expect(mockApiFetch.mock.calls[0]).toHaveLength(1);
    expect(mockApiFetch.mock.calls[1]).toHaveLength(1);
  });
});
