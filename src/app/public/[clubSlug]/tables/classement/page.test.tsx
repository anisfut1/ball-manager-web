// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockProof = vi.fn();
const mockViewer = vi.fn();
vi.mock("@/lib/api/publicViewer", () => ({ getPublicViewerProof: (...a: unknown[]) => mockProof(...a), getPublicViewer: (...a: unknown[]) => mockViewer(...a) }));
const mockLeaderboard = vi.fn();
vi.mock("@/lib/api/publicTables", () => ({ getTableLeaderboard: (...a: unknown[]) => mockLeaderboard(...a) }));

import { VISITOR } from "@/lib/api/publicViewerState";
import Page from "./page";

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mockViewer.mockResolvedValue(VISITOR);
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

  it("anonyme : aucun lien vers une fiche, et la page dit pourquoi les noms sont abrégés", async () => {
    mockProof.mockResolvedValue({ accessToken: null, headers: {}, present: false });
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.getByText("Noms abrégés et sans photo pour les visiteurs")).toBeTruthy();
  });

  it("membre reconnu : lien vers la fiche, sans la mention", async () => {
    mockProof.mockResolvedValue({ accessToken: null, headers: { "X-Personal-Link-Token": "token-aaaa-1111" }, present: true });
    mockViewer.mockResolvedValue({ ...VISITOR, isMember: true });
    await renderPage();
    expect(playerLinks().map((a) => a.getAttribute("href"))).toEqual(["/public/sete/joueurs/uuid-1"]);
    expect(screen.queryByText(/Noms abrégés/)).toBeNull();
  });

  it("preuve refusée ou compte en attente : version abrégée, donc aucun lien ; API en panne : rien n'est affirmé", async () => {
    mockProof.mockResolvedValue({ accessToken: "jwt", headers: {}, present: true });
    mockViewer.mockResolvedValue({ ...VISITOR, account: { name: null, email: "a@exemple.test" } });
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.getByText(/tant que le club n'a pas validé ton compte/)).toBeTruthy();
    cleanup();
    mockViewer.mockResolvedValue(null);
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.queryByText(/Noms abrégés/)).toBeNull();
  });
});
