import { beforeEach, expect, it, vi } from "vitest";
import { publicTeamPolls } from "./polls";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ apiFetch }));
vi.mock("./publicTokenTransport", () => ({ accountAccessFor: async () => "jwt" }));

beforeEach(() => apiFetch.mockReset().mockResolvedValue({ polls: [] }));

it("les liens voyagent dans le corps, jamais dans l'adresse", async () => {
  const t = ["lien-secret"];
  await publicTeamPolls.list("mon club", t);
  await publicTeamPolls.results("mon club", t, "p/1");
  await publicTeamPolls.recipients("mon club", t, "p1", { status: "answered" });
  await publicTeamPolls.reopen("mon club", t, "p1");
  await publicTeamPolls.remove("mon club", t, "p1");
  const calls = apiFetch.mock.calls as [string, { method: string; body: { tokens: string[] }; accessToken: string }][];
  expect(calls.map(([path]) => path)).toEqual(["/list", "/p%2F1/results", "/p1/recipients", "/p1/reopen", "/p1/delete"].map((rest) => `/v1/public/clubs/mon%20club/team-polls${rest}`));
  for (const [path, init] of calls) {
    expect(path).not.toContain("lien-secret");
    expect(init).toMatchObject({ method: "POST", accessToken: "jwt", body: { tokens: t } });
  }
  expect(calls[3]![1].body).toEqual({ tokens: t });
});
