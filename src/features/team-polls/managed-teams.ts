import { getPublicHome } from "@/lib/api/publicHome";
import { listPublicTeams } from "@/lib/api/publicMatches";
import { teamDisplayName } from "@/features/team-life/labels";

export interface ManagedTeam {
  id: string;
  name: string;
}

/**
 * Équipes que les personnes de l'appareil gèrent : celles qu'elles coachent,
 * ou toutes les équipes actives pour un admin du club. Toutes les personnes
 * comptent : un coach qui a ouvert l'onglet d'un enfant garde ses équipes.
 * Simple aide à l'affichage, l'API reste seule juge (`NOT_TEAM_COACH`).
 */
export async function loadManagedTeams(clubSlug: string, tokens: readonly string[]): Promise<ManagedTeam[]> {
  const settled = await Promise.allSettled(tokens.map((token) => getPublicHome(clubSlug, token)));
  const homes = settled.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const failure = settled.find((r) => r.status === "rejected");
  const byId = new Map(homes.flatMap((h) => h.teams.filter((t) => t.relation === "COACH")).map((t) => [t.id, t.name]));
  if (homes.some((h) => h.roles.admin)) {
    for (const t of await listPublicTeams(clubSlug)) if (t.active && !byId.has(t.id)) byId.set(t.id, teamDisplayName(t));
  }
  // Un lien en panne ne cache pas les équipes des autres ; sans aucune équipe, on ne conclut pas « pas coach » sur une panne.
  if (byId.size === 0 && failure) throw failure.reason;
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
}
