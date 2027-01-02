import type { TeamDto } from "@/lib/api/clubs";
import type { ListMatchesParams, MatchListItemDto } from "@/lib/api/matches";
import type { MatchFiltersState } from "./match-filters";

/**
 * Paramètres de requête pour la liste des matchs (LOT-06, `FF_MATCHES_SERVER_FILTERS`) : la période seulement, par
 * `from`/`to` (jamais `period=weekend`, sémantique non confirmée, Q-014). « À venir » : `from = now` ; « Passés » : `to = now`.
 * Équipes et lieu restent filtrés ici : le panneau de filtre écrit le nombre de matchs de CHAQUE équipe (plan 38).
 * Le mode « Journée » garde toute la saison : le sélecteur a besoin des comptes par semaine, qu'aucun endpoint ne fournit
 * encore (`04-contrats-api.md` B.3, `/matches/weekends`).
 */
export function buildServerMatchQuery(filters: Pick<MatchFiltersState, "when">, seasonStart: Date, now: Date): ListMatchesParams {
  if (filters.when === "upcoming") return { from: now.toISOString() };
  return { from: seasonStart.toISOString(), ...(filters.when === "past" ? { to: now.toISOString() } : {}) };
}

/** Charge équipes et matchs pour la vue « Matchs » (club ou public), en parallèle. Flag désactivé : saison entière. */
export async function loadMatchesForView(options: {
  serverFilters: boolean;
  filters: MatchFiltersState;
  seasonStart: Date;
  now: Date;
  fetchTeams: () => Promise<TeamDto[]>;
  fetchMatches: (params: ListMatchesParams) => Promise<MatchListItemDto[]>;
}): Promise<{ teams: TeamDto[]; matches: MatchListItemDto[] }> {
  const { serverFilters, filters, seasonStart, now, fetchTeams, fetchMatches } = options;
  const query = serverFilters ? buildServerMatchQuery(filters, seasonStart, now) : { from: seasonStart.toISOString() };
  const [teams, matches] = await Promise.all([fetchTeams(), fetchMatches(query)]);
  return { teams, matches };
}
