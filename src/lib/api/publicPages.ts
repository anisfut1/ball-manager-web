import "server-only";
import { cache } from "react";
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

export const loadResultGroups = cache(async (clubSlug: string): Promise<ResultGroup[]> => {
  const now = new Date();
  const [club, matches, standings] = await Promise.all([
    loadPublicClub(clubSlug),
    listPublicMatches(clubSlug, { from: currentSeasonStart(now).toISOString(), to: now.toISOString() }),
    listPublicStandings(clubSlug).catch(() => []),
  ]);
  return buildResultGroups(matches, standings, club.name, now);
});

export const loadPublicMatch = cache(async (clubSlug: string, matchId: string): Promise<MatchDetailsDto> => getPublicMatch(clubSlug, matchId, await getPublicViewerProof(clubSlug)));
