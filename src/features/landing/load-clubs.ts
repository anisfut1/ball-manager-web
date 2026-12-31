import "server-only";
import { isClubSearchable } from "@/config/site";
import { listPublicClubs } from "@/lib/api/publicTables";
import { byName, type LandingClub } from "./club-search";

/** Clubs de la page d'accueil, sans le club de démonstration. API en panne : aucun, la page s'affiche quand même. */
export async function loadLandingClubs(): Promise<LandingClub[]> {
  const clubs = await listPublicClubs().catch(() => []);
  return byName(clubs.filter((club) => isClubSearchable(club.slug)).map(({ slug, name, logoUrl }) => ({ slug, name, logoUrl })));
}
