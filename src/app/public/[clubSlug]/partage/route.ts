import { clubImage } from "@/features/share/share-image";
import { SHARE_CACHE, shareResponse } from "@/features/share/share-response";
import { groupTeamName, recordText } from "@/features/share/share-text";
import { loadPublicClub, loadResultGroups } from "@/lib/api/publicPages";

/** Image d'un lien partagé du club, ou d'une de ses équipes (`?equipe=`). */
export async function GET(request: Request, { params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const equipe = new URL(request.url).searchParams.get("equipe");
  return shareResponse(async () => {
    const [club, groups] = await Promise.all([loadPublicClub(clubSlug), equipe ? loadResultGroups(clubSlug) : []]);
    const group = groups.find((g) => g.key === equipe);
    const line = group ? [groupTeamName(group, club.name), recordText(group.record)].filter(Boolean).join(" · ") : "Matchs, résultats et classements";
    return clubImage(club, line, SHARE_CACHE);
  });
}
