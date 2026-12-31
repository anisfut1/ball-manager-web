// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { convocation, matchData } from "./match-prep.fixture";

const state = vi.hoisted(() => ({ identity: { token: "as:enfant" } as { token: string } | null, accountUnreachable: false, refresh: vi.fn() }));
const clients = vi.hoisted(() => ({}) as Record<string, Record<string, ReturnType<typeof vi.fn>>>);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => state }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => ["as:enfant", "as:coach"], removeDeviceTokens: () => undefined }));
vi.mock("./team-life-client", () => ({ clubTeamLifeClient: () => clients.club, publicTeamLifeClient: (_slug: string, token: string) => clients[token] }));
const { ClubConvocationApp, PublicConvocationApp } = await import("./ConvocationApp");

const refused = () => ({ match: vi.fn().mockRejectedValue(new ApiError(403, "X", "Réservé.")) });
const coach = (data = matchData({ convocation: convocation() })) => ({ match: vi.fn().mockResolvedValue(data), saveDraft: vi.fn().mockResolvedValue(data), preview: vi.fn().mockResolvedValue({ recipientsCount: 2, samples: [], unavailableSelected: [], blockers: [] }) });
const open = () => render(<PublicConvocationApp clubSlug="demo" matchId="m1" timezone="Europe/Paris" matchHref="/m" />);

beforeEach(() => {
  Object.assign(state, { identity: { token: "as:enfant" }, accountUnreachable: false });
  Object.assign(clients, { "as:enfant": refused(), "as:coach": coach(), club: refused() });
});
afterEach(cleanup);

it("l'onglet d'un enfant est ouvert : la page s'ouvre avec la personne qui coache", async () => {
  open();
  expect(await screen.findByRole("checkbox", { name: /Lina/ })).toBeTruthy();
});

it("personne n'est coach, ou visiteur : « Réservé », avec le match ; rien n'est écrit", async () => {
  clients["as:coach"] = refused();
  open();
  expect(await screen.findByText("Réservé au coach de l'équipe")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Voir le match" }).getAttribute("href")).toBe("/m");
  cleanup();
  state.identity = null;
  open();
  expect(screen.getByText("Réservé au coach de l'équipe")).toBeTruthy();
  cleanup();
  render(<ClubConvocationApp clubId="c" matchId="m1" timezone="Europe/Paris" matchHref="/m" />);
  expect(await screen.findByText("Réservé au coach de l'équipe")).toBeTruthy();
});

it("panne du compte ou du serveur : « Réessayer », jamais « Réservé »", async () => {
  state.identity = null;
  state.accountUnreachable = true;
  open();
  expect(screen.queryByText("Réservé au coach de l'équipe")).toBeNull();
  expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
  cleanup();
  Object.assign(state, { identity: { token: "as:coach" }, accountUnreachable: false });
  clients["as:coach"] = { ...coach(), match: vi.fn().mockRejectedValueOnce(new Error("Service en panne.")).mockResolvedValue(matchData({ convocation: convocation() })) };
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("checkbox", { name: /Lina/ })).toBeTruthy();
});

it("match passé : expliqué, aucun brouillon créé", async () => {
  state.identity = { token: "as:coach" };
  clients["as:coach"] = coach(matchData({ matchClosed: true }));
  open();
  expect(await screen.findByText("La convocation ne peut plus partir")).toBeTruthy();
  await waitFor(() => expect(clients["as:coach"]!.match).toHaveBeenCalled());
  expect(clients["as:coach"]!.saveDraft).not.toHaveBeenCalled();
});
