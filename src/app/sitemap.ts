import type { MetadataRoute } from "next";
import { isClubSearchable, SITE_URL } from "@/config/site";
import { loadResultGroups } from "@/lib/api/publicPages";
import { listPublicClubs } from "@/lib/api/publicTables";

/** À la demande : les équipes et les dates viennent de l'API, injoignable pendant le build. */
export const dynamic = "force-dynamic";

/** Pages à montrer dans Google : accueil, aide, résultats, matchs et chaque équipe, pour chaque club actif. Rien d'autre. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const clubs = (await listPublicClubs()).filter(({ slug }) => isClubSearchable(slug));
  const pages = await Promise.all(
    clubs.map(async ({ slug }) => {
      const base = `${SITE_URL}/public/${encodeURIComponent(slug)}`;
      // Un club en panne garde ses deux pages principales, sans toucher aux autres clubs.
      const groups = await loadResultGroups(slug).catch(() => []);
      const teams = groups.map((group) => ({ url: `${base}/resultats?equipe=${encodeURIComponent(group.key)}`, lastModified: group.results[0]?.matchDatetime ?? undefined }));
      const latest = teams.map((team) => team.lastModified).filter((date) => date !== undefined).sort().at(-1);
      return [{ url: `${base}/resultats`, lastModified: latest }, { url: `${base}/matchs` }, ...teams];
    }),
  );
  return [{ url: `${SITE_URL}/` }, { url: `${SITE_URL}/support` }, ...pages.flat()];
}
