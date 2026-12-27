import { matchImage } from "@/features/share/share-image";
import { SHARE_CACHE, shareResponse } from "@/features/share/share-response";
import { matchShare } from "@/features/share/share-text";
import { getPublicMatch } from "@/lib/api/publicMatches";
import { loadPublicClub } from "@/lib/api/publicPages";

/** Image d'un lien de match partagé. Lue sans l'identité du visiteur : la réponse est gardée en cache pour tous. */
export async function GET(_request: Request, { params }: { params: Promise<{ clubSlug: string; id: string }> }) {
  const { clubSlug, id } = await params;
  return shareResponse(async () => {
    const [club, match] = await Promise.all([loadPublicClub(clubSlug), getPublicMatch(clubSlug, id)]);
    return matchImage(club, matchShare(match, club), SHARE_CACHE);
  });
}
