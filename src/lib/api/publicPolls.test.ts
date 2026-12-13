import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publicPolls } from "./polls";
import { clubTeamLife, publicTeamLife } from "./teamLife";

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const call = () => {
  const [url, init] = fetchMock.mock.calls[0]!;
  return { url: String(url), method: init.method as string, body: init.body ? JSON.parse(init.body as string) : undefined };
};

describe("sondages publics", () => {
  it("détail : POST avec les liens dans le corps, jamais dans l'URL", async () => {
    await publicPolls.detail("club-a", ["tok1", "tok2"], "p1");
    expect(call()).toEqual({ url: "https://api.test.example.com/v1/public/clubs/club-a/polls/p1", method: "POST", body: { tokens: ["tok1", "tok2"] } });
  });

  it("réponse : licencieId et optionIds ou textAnswer", async () => {
    await publicPolls.respond("club-a", ["tok1"], "p1", { licencieId: "l1", optionIds: ["o1"] });
    expect(call()).toMatchObject({ url: "https://api.test.example.com/v1/public/clubs/club-a/polls/p1/respond", method: "POST", body: { tokens: ["tok1"], licencieId: "l1", optionIds: ["o1"] } });
  });
});

describe("relances avec message", () => {
  it("match, public : le message part dans le corps, rien sans message", async () => {
    await publicTeamLife.remind("club-a", "tok", "m1", "  Merci de répondre  ");
    expect(call()).toMatchObject({ url: expect.stringContaining("/team-life/matches/m1/remind"), body: { message: "Merci de répondre" } });
    fetchMock.mockClear();
    await publicTeamLife.remind("club-a", "tok", "m1");
    expect(call().body).toBeUndefined();
  });

  it("entraînement : bonne route, club et public", async () => {
    await publicTeamLife.remindTraining("club-a", "tok", "o1", "Message");
    expect(call()).toMatchObject({ url: "https://api.test.example.com/v1/public/clubs/club-a/team-life/trainings/o1/remind", method: "POST", body: { message: "Message" } });
    fetchMock.mockClear();
    const fetcher = vi.fn().mockResolvedValue({});
    await clubTeamLife.remindTraining(fetcher as never, "club-1", "o1", "Message");
    expect(fetcher).toHaveBeenCalledWith("/v1/clubs/club-1/team-life/trainings/o1/remind", { method: "POST", body: { message: "Message" } });
    await clubTeamLife.remind(fetcher as never, "club-1", "m1");
    expect(fetcher).toHaveBeenLastCalledWith("/v1/clubs/club-1/team-life/matches/m1/remind", { method: "POST", body: undefined });
  });
});
