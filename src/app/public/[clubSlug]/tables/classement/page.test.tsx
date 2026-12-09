// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockProof = vi.fn();
vi.mock("@/lib/api/publicViewer", () => ({ getPublicViewerProof: (...a: unknown[]) => mockProof(...a) }));
const mockLeaderboard = vi.fn();
vi.mock("@/lib/api/publicTables", () => ({ getTableLeaderboard: (...a: unknown[]) => mockLeaderboard(...a) }));

import Page from "./page";

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mockLeaderboard.mockResolvedValue({
    totalDone: 1,
    entries: [{ rank: 1, licencie: { id: "uuid-1", firstName: "Lina", lastName: "M.", photoUrl: null }, done: 1, upcoming: 0, byRole: [] }],
  });
});

const renderPage = async () => render(await Page({ params: Promise.resolve({ clubSlug: "sete" }) }));
const playerLinks = () => screen.queryAllByRole("link").filter((a) => a.getAttribute("href")?.includes("/joueurs/"));

describe("classement public", () => {
  it("transmet la preuve du visiteur à l'API", async () => {
    const proof = { accessToken: "jwt", headers: {}, present: true };
    mockProof.mockResolvedValue(proof);
    await renderPage();
    expect(mockLeaderboard).toHaveBeenCalledWith("sete", proof);
  });

  it("anonyme : aucun lien vers une fiche", async () => {
    mockProof.mockResolvedValue({ accessToken: null, headers: {}, present: false });
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
  });

  it("avec une preuve : lien vers la fiche", async () => {
    mockProof.mockResolvedValue({ accessToken: null, headers: { "X-Personal-Link-Token": "token-aaaa-1111" }, present: true });
    await renderPage();
    expect(playerLinks().map((a) => a.getAttribute("href"))).toEqual(["/public/sete/joueurs/uuid-1"]);
  });
});
