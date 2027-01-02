import "server-only";
import { getServerAccessToken } from "@/lib/api/auth.server";
import { getTableLeaderboard, type TableLeaderboardDto } from "@/lib/api/publicTables";

/** Le classement lu par l'espace club, avec la session : sans elle, l'API réduit les noms et donne aux mineurs un identifiant au hasard. */
export async function loadClubLeaderboard(clubSlug: string): Promise<TableLeaderboardDto> {
  const accessToken = await getServerAccessToken();
  return getTableLeaderboard(clubSlug, accessToken ? { accessToken, headers: {}, present: true } : undefined);
}
