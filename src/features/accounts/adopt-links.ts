import { getAccountAccessToken, isAccountToken } from "@/lib/account/client";
import { linkLicencie } from "@/lib/api/accounts";
import { ApiError } from "@/lib/api/errors";
import { getPublicMe } from "@/lib/api/publicTables";
import { dropSessionTokens, fetchSessionTokens } from "@/lib/public-session/client";
import { getDeviceTokens, removeDeviceTokens } from "@/lib/publicToken";

/**
 * Compte créé (ou ouvert) sur un appareil où l'on entrait avec des liens personnels : chaque personne suivie passe sur
 * le compte. Le lien en est la preuve, le rattachement est immédiat. Un lien rattaché ne sert plus, il est oublié ;
 * un échec ne bloque jamais la connexion, le lien reste alors en place jusqu'à sa fin.
 */
export async function adoptPersonalLinks(clubSlug: string): Promise<void> {
  const tokens = [...new Set([...getDeviceTokens(clubSlug), ...((await fetchSessionTokens(clubSlug)) ?? [])])].filter((t) => !isAccountToken(t));
  if (tokens.length === 0) return;
  const accessToken = await getAccountAccessToken(clubSlug);
  if (!accessToken) return;

  const adopted: string[] = [];
  for (const token of tokens) {
    try {
      const { licencie } = await getPublicMe(clubSlug, token);
      const { status } = await linkLicencie(clubSlug, accessToken, { licencieId: licencie.id, personalLinkToken: token });
      if (status === "active") adopted.push(token);
    } catch (error) {
      // Réseau coupé : le lien reste, les autres sont quand même repris. Lien révoqué ou expiré : il ne sert plus à rien.
      if (error instanceof ApiError && error.isUnauthorized) adopted.push(token);
    }
  }
  if (adopted.length === 0) return;
  removeDeviceTokens(clubSlug, adopted);
  await dropSessionTokens(clubSlug, adopted);
}
