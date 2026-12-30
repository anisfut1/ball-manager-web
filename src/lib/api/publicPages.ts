import "server-only";
import { cache } from "react";
import { buildCupGroups, type CupGroup } from "@/features/results/cup-groups";
import { buildResultGroups, type ResultGroup } from "@/features/results/result-groups";
import { currentSeasonStart } from "@/lib/season";
import type { MatchDetailsDto } from "./matches";
import { getPublicMatch, listPublicMatches, listPublicStandings } from "./publicMatches";
import { getPublicClub, type PublicClubDto } from "./publicTables";
import { getPublicViewerProof } from "./publicViewer";

/**
 * Lectures partagées par une page et ses métadonnées (titre, aperçu de
 * partage) : `cache()` ne fait qu'un appel par requête, jamais entre deux visiteurs.
 */
export const loadPublicClub = cache((clubSlug: string): Promise<PublicClubDto> => getPublicClub(clubSlug));

/** Matchs de la saison jusqu'à maintenant, lus une fois pour le championnat et les coupes. */
const loadSeasonMatches = cache(async (clubSlug: string) => {
  const now = new Date();
  return { now, matches: await listPublicMatches(clubSlug, { from: currentSeasonStart(now).toISOString(), to: now.toISOString() }) };
});

export const loadResultGroups = cache(async (clubSlug: string): Promise<ResultGroup[]> => {
  const [club, { now, matches }, standings] = await Promise.all([
    loadPublicClub(clubSlug),
    loadSeasonMatches(clubSlug),
    listPublicStandings(clubSlug).catch(() => []),
  ]);
  return buildResultGroups(matches, standings, club.name, now);
});

export const loadCupGroups = cache(async (clubSlug: string): Promise<CupGroup[]> => {
  const { now, matches } = await loadSeasonMatches(clubSlug);
  return buildCupGroups(matches, now);
});

export const loadPublicMatch = cache(async (clubSlug: string, matchId: string): Promise<MatchDetailsDto> => getPublicMatch(clubSlug, matchId, await getPublicViewerProof(clubSlug)));
