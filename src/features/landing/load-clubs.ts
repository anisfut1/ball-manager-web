import "server-only";
import { isClubSearchable } from "@/config/site";
import { listPublicClubs } from "@/lib/api/publicTables";
import { byName, type LandingClub } from "./club-search";

/** La page attend cette liste pour s'afficher : au-delà, elle se montre sans. */
const TIMEOUT_MS = 2500;

/** Clubs actifs. API en panne ou trop lente : aucun, la page d'accueil s'affiche quand même. */
export async function loadActiveClubs(): Promise<LandingClub[]> {
  const clubs = await listPublicClubs({ timeoutMs: TIMEOUT_MS }).catch(() => []);
  return clubs.map(({ slug, name, logoUrl }) => ({ slug, name, logoUrl }));
}

/** Ceux que la page d'accueil montre : par ordre alphabétique, jamais le club de démonstration. */
export const landingClubs = (clubs: readonly LandingClub[]) => byName(clubs.filter((club) => isClubSearchable(club.slug)));
