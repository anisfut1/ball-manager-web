// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PublicMatchTeamLifeBlock } from "./MatchTeamLifeBlocks";

const tokens = vi.hoisted(() => ({ coach: "", asked: [] as string[] }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: { token: "as:enfant" } }) }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => ["as:enfant", "as:coach"], removeDeviceTokens: () => undefined }));
vi.mock("./team-life-client", () => ({ clubTeamLifeClient: () => ({}), publicTeamLifeClient: (_slug: string, token: string) => ({ token }) }));
vi.mock("./MatchTeamLifePanel", async () => {
  const { useEffect } = await import("react");
  return {
    MatchTeamLifePanel: ({ client, onHidden }: { client: { token: string }; onHidden: () => void }) => {
      const allowed = client.token === tokens.coach;
      useEffect(() => {
        tokens.asked.push(client.token);
        if (!allowed) onHidden();
      }, [allowed, client.token, onHidden]);
      return allowed ? <p>Bloc du coach</p> : null;
    },
  };
});

beforeEach(() => {
  tokens.asked = [];
});
afterEach(cleanup);

it("onglet d'un enfant ouvert : le coach retrouve quand même son bloc sur la fiche du match", async () => {
  tokens.coach = "as:coach";
  render(<PublicMatchTeamLifeBlock clubSlug="demo" matchId="m1" timezone="Europe/Paris" matchHref="/m" />);
  expect(await screen.findByText("Bloc du coach")).toBeTruthy();
  expect(tokens.asked).toEqual(["as:enfant", "as:coach"]);
});

it("personne n'est coach de ce match : rien, et chacun n'est essayé qu'une fois", async () => {
  tokens.coach = "personne";
  const { container } = render(<PublicMatchTeamLifeBlock clubSlug="demo" matchId="m1" timezone="Europe/Paris" matchHref="/m" />);
  await waitFor(() => expect(tokens.asked).toHaveLength(2));
  expect(container.textContent).toBe("");
});
