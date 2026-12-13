import { beforeEach, describe, expect, it, vi } from "vitest";

const club = { remind: vi.fn(), remindTraining: vi.fn() };
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { teamLife: new Proxy({}, { get: (_t, key: string) => (club as Record<string, unknown>)[key] ?? vi.fn() }) } }));
const pub = { remind: vi.fn(), remindTraining: vi.fn() };
vi.mock("@/lib/api/teamLife", () => ({ publicTeamLife: new Proxy({}, { get: (_t, key: string) => (pub as Record<string, unknown>)[key] ?? vi.fn() }) }));

const { clubTeamLifeClient, publicTeamLifeClient } = await import("./team-life-client");

beforeEach(() => vi.clearAllMocks());

describe("clients Vie d'équipe : relances", () => {
  it("club : match et entraînement, avec le message", () => {
    const client = clubTeamLifeClient("club-1");
    client.remind("m1", "Msg");
    client.remindTraining("o1", "Msg");
    expect(club.remind).toHaveBeenCalledWith("club-1", "m1", "Msg");
    expect(club.remindTraining).toHaveBeenCalledWith("club-1", "o1", "Msg");
  });

  it("public : match et entraînement, avec le lien personnel et le message", () => {
    const client = publicTeamLifeClient("sete", "tok");
    client.remind("m1");
    client.remindTraining("o1", "Msg");
    expect(pub.remind).toHaveBeenCalledWith("sete", "tok", "m1", undefined);
    expect(pub.remindTraining).toHaveBeenCalledWith("sete", "tok", "o1", "Msg");
  });
});
