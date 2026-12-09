import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/publicViewer", () => ({ getPublicViewerProof: async () => ({ accessToken: null, headers: {}, present: false }) }));

import * as player from "./[clubSlug]/joueurs/[licencieId]/page";
import * as match from "./[clubSlug]/matchs/[id]/page";
import * as leaderboard from "./[clubSlug]/tables/classement/page";
import * as results from "./[clubSlug]/resultats/page";
import * as matches from "./[clubSlug]/matchs/page";
import * as planning from "./[clubSlug]/planning/page";
import * as teams from "./[clubSlug]/equipes/page";

type WithMetadata = { metadata?: { robots?: unknown } };

describe("pages publiques de personnes : noindex, nofollow", () => {
  it.each([
    ["fiche joueur", player],
    ["détail de match", match],
    ["classement des tables", leaderboard],
  ])("%s", (_n, page) => {
    expect((page as WithMetadata).metadata?.robots).toEqual({ index: false, follow: false });
  });
});

describe("sentinelle : le reste reste indexable", () => {
  it.each([
    ["résultats", results],
    ["liste des matchs", matches],
    ["planning", planning],
    ["équipes", teams],
  ])("%s : pas de noindex", (_n, page) => {
    expect((page as WithMetadata).metadata?.robots).toBeUndefined();
  });

  it("aucun robots.ts dans ce lot : un Disallow empêcherait les robots de lire le noindex", () => {
    for (const ext of ["ts", "tsx", "js"]) expect(existsSync(path.join(process.cwd(), "src/app", `robots.${ext}`))).toBe(false);
  });
});
