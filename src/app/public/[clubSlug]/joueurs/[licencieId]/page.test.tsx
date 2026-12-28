import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/lib/api/publicViewer", () => ({ getPublicVisit: async () => ({ viewer: null, proof: { accessToken: null, headers: {}, present: false } }) }));
const mockPlayer = vi.fn();
vi.mock("@/lib/api/publicMatches", () => ({ getPublicPlayer: (...a: unknown[]) => mockPlayer(...a) }));
vi.mock("@/lib/api/publicTables", () => ({ getPublicClub: async () => ({ name: "Club" }) }));

import { notFound } from "next/navigation";
import Page from "./page";

beforeEach(() => vi.clearAllMocks());

describe("fiche joueur publique", () => {
  it("404 de l'API (fiche d'un mineur pour un anonyme) : page « introuvable » existante", async () => {
    mockPlayer.mockRejectedValue(new ApiError(404, "NOT_FOUND", "Joueur introuvable."));
    await expect(Page({ params: Promise.resolve({ clubSlug: "sete", licencieId: "uuid" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("une autre erreur n'est pas masquée en 404", async () => {
    mockPlayer.mockRejectedValue(new ApiError(500, "INTERNAL", "boom"));
    await expect(Page({ params: Promise.resolve({ clubSlug: "sete", licencieId: "uuid" }), searchParams: Promise.resolve({}) })).rejects.toThrow("boom");
    expect(notFound).not.toHaveBeenCalled();
  });
});
