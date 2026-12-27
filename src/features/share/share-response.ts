import "server-only";
import { ApiError } from "@/lib/api/client";
import { logError } from "@/lib/logger";

/** Gardée 5 min par les robots et 15 min par Vercel : un score tout juste saisi apparaît vite. */
export const SHARE_CACHE = { "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" };
/** Un logo prévu manque, souvent une panne passagère : l'image est redessinée au bout d'une minute. */
export const SHARE_CACHE_INCOMPLETE = { "Cache-Control": "public, max-age=60, s-maxage=60" };

/** Image, ou réponse vide : l'aperçu s'affiche alors sans image, jamais une page d'erreur. */
export async function shareResponse(draw: () => Promise<Response>): Promise<Response> {
  try {
    return await draw();
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return new Response(null, { status: 404 });
    logError("Image de partage indisponible", error);
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
