// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockProof = { accessToken: "jwt", headers: {}, present: true };
const mockViewer = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: null, viewer: null, clubSlug: "sete" }) }));
vi.mock("@/lib/api/publicViewer", () => ({ getPublicVisit: async () => ({ viewer: await mockViewer(), proof: mockProof }) }));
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
    await renderPage();
    expect(mockLeaderboard).toHaveBeenCalledWith("sete", mockProof);
  });

  it("anonyme : aucun lien vers une fiche, et la page dit pourquoi les noms sont abrégés", async () => {
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.getByText("Noms abrégés et sans photo pour les visiteurs")).toBeTruthy();
  });

  it("membre reconnu : lien vers la fiche, sans la mention", async () => {
    mockViewer.mockResolvedValue({ ...VISITOR, isMember: true });
    await renderPage();
    expect(playerLinks().map((a) => a.getAttribute("href"))).toEqual(["/public/sete/joueurs/uuid-1"]);
    expect(screen.queryByText(/Noms abrégés/)).toBeNull();
  });

  it("preuve refusée ou compte en attente : version abrégée, donc aucun lien ; API en panne : rien n'est affirmé", async () => {
    mockViewer.mockResolvedValue({ ...VISITOR, account: { name: null, email: "a@exemple.test" }, isPending: true });
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.getByText(/tant que le club n'a pas validé ton compte/)).toBeTruthy();
    cleanup();
    mockViewer.mockResolvedValue({ ...VISITOR, account: { name: null, email: "a@exemple.test" } });
    await renderPage();
    expect(screen.getByText(/pas rattaché à ce club/)).toBeTruthy();
    cleanup();
    mockViewer.mockResolvedValue(null);
    await renderPage();
    expect(playerLinks()).toHaveLength(0);
    expect(screen.queryByText(/Noms abrégés/)).toBeNull();
  });
});
