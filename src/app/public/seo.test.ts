import type { Metadata } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.hoisted(() => ({ loadPublicClub: vi.fn(), loadPublicMatch: vi.fn(), loadResultGroups: vi.fn() }));
vi.mock("@/lib/api/publicPages", () => load);

import { ApiError } from "@/lib/api/errors";
import robots from "../robots";
import * as home from "./[clubSlug]/accueil/page";
import * as player from "./[clubSlug]/joueurs/[licencieId]/page";
import { generateMetadata as layoutMetadata } from "./[clubSlug]/layout";
import { generateMetadata as matchMetadata } from "./[clubSlug]/matchs/[id]/page";
import { generateMetadata as matchesMetadata } from "./[clubSlug]/matchs/page";
import * as planning from "./[clubSlug]/planning/page";
import { generateMetadata as resultsMetadata } from "./[clubSlug]/resultats/page";
import * as leaderboard from "./[clubSlug]/tables/classement/page";

const HIDDEN = { index: false, follow: false };
const SHOWN = { index: true, follow: true };
const params = Promise.resolve({ clubSlug: "demo", id: "m1" });
const results = (query: Record<string, string> = {}): Promise<Metadata> => resultsMetadata({ params, searchParams: Promise.resolve(query) });

beforeEach(() => {
  load.loadPublicClub.mockResolvedValue({ slug: "demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" });
  load.loadResultGroups.mockResolvedValue([{ key: "u13-f", label: "U13 (F)", record: { won: 8, lost: 2, draw: 0 }, results: [], standings: [] }]);
  load.loadPublicMatch.mockResolvedValue({ id: "m1", matchDatetime: "2026-12-19T19:00:00Z", isHome: true, teamName: "Seniors", competitionName: null, categoryLabel: null, opponentName: "Mauguio", opponentLogoUrl: null, venueLabel: null, scoreHome: 72, scoreAway: 58, status: "played", participants: [{ firstName: "Lina", lastName: "Sentinelle" }] });
});

describe("cachées à Google", () => {
  it("toute page d'un club, par défaut ; et les pages de personnes, explicitement", async () => {
    expect((await layoutMetadata({ params })).robots).toEqual(HIDDEN);
    for (const page of [player, leaderboard]) expect((page.metadata as Metadata).robots).toEqual(HIDDEN);
    for (const page of [home, planning]) expect((page.metadata as Metadata).robots).toBeUndefined();
  });

  it("détail de match : caché mais partageable (score, jamais un nom de personne), même si l'API échoue", async () => {
    const metadata = await matchMetadata({ params });
    expect(metadata).toMatchObject({ robots: HIDDEN, title: { absolute: "Club Démo 72 – 58 Mauguio" }, openGraph: { images: [{ url: expect.stringMatching(/^\/public\/demo\/matchs\/m1\/partage\?v=[0-9a-f]{8}$/), width: 1200, height: 630 }] } });
    expect(JSON.stringify(metadata)).not.toMatch(/Sentinelle|Lina/);
    load.loadPublicMatch.mockRejectedValueOnce(new Error("panne"));
    expect(await matchMetadata({ params })).toEqual({ robots: HIDDEN });
  });

  it("robots.txt ne ferme pas /public : un robot refusé à l'entrée ne lirait pas le noindex", () => {
    const { disallow } = robots().rules as { disallow: string[] };
    expect(disallow.filter((path) => "/public/demo/joueurs/x".startsWith(path))).toEqual([]);
  });
});

describe("montrées à Google", () => {
  it("résultats : général, puis un titre et une adresse par équipe", async () => {
    expect(await results()).toMatchObject({ title: "Résultats et classements", robots: SHOWN, alternates: { canonical: "/public/demo/resultats" }, openGraph: { title: "Résultats et classements · Club Démo" } });
    const team = await results({ equipe: "u13-f" });
    expect(team).toMatchObject({ title: "Résultats U13 (F)", robots: SHOWN, alternates: { canonical: "/public/demo/resultats?equipe=u13-f" }, openGraph: { title: "Résultats U13 (F) · Club Démo" } });
    expect(team.description).toBe("8 victoires, 2 défaites. Scores, classement et derniers matchs de l'équipe U13 (F) de Club Démo.");
  });

  it("équipe inventée dans l'adresse : renvoyée à la page générale", async () => {
    expect((await results({ equipe: "nimporte" })).alternates).toEqual({ canonical: "/public/demo/resultats" });
  });

  it("matchs : une seule adresse officielle, quels que soient les filtres", async () => {
    expect(await matchesMetadata({ params })).toMatchObject({ title: "Matchs de la saison", robots: SHOWN, alternates: { canonical: "/public/demo/matchs" } });
  });

  it("API en panne : la page n'est pas retirée de Google pour autant ; club inconnu : cachée", async () => {
    load.loadPublicClub.mockRejectedValue(new ApiError(503, "DOWN", "panne"));
    expect(await results()).toEqual({ robots: SHOWN });
    expect(await matchesMetadata({ params })).toEqual({ robots: SHOWN });
    load.loadPublicClub.mockRejectedValue(new ApiError(404, "NOT_FOUND", "inconnu"));
    expect(await results()).toEqual({});
    expect(await matchesMetadata({ params })).toEqual({});
    expect((await layoutMetadata({ params })).robots).toEqual(HIDDEN);
  });
});
