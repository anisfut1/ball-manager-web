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
export async function adoptPersonalLinks(clubSlug: string): Promise<{ adopted: number; left: number }> {
  const tokens = [...new Set([...getDeviceTokens(clubSlug), ...((await fetchSessionTokens(clubSlug)) ?? [])])].filter((t) => !isAccountToken(t));
  if (tokens.length === 0) return { adopted: 0, left: 0 };
  const accessToken = await getAccountAccessToken(clubSlug);
  if (!accessToken) return { adopted: 0, left: tokens.length };

  const adopted: string[] = [];
  const dead: string[] = [];
  for (const token of tokens) {
    let licencieId: string;
    try {
      licencieId = (await getPublicMe(clubSlug, token)).licencie.id;
    } catch (error) {
      // Lien révoqué ou expiré : il ne sert plus à rien. Panne : il reste.
      if (error instanceof ApiError && error.isUnauthorized) dead.push(token);
      continue;
    }
    try {
      const { status } = await linkLicencie(clubSlug, accessToken, { licencieId, personalLinkToken: token });
      if (status === "active") adopted.push(token);
    } catch {
      // Rattachement refusé ou en panne (compte compris) : le lien reste, les autres sont quand même repris.
    }
  }
  const done = [...adopted, ...dead];
  const result = { adopted: adopted.length, left: tokens.length - done.length };
  if (done.length === 0) return result;
  removeDeviceTokens(clubSlug, done);
  await dropSessionTokens(clubSlug, done);
  return result;
}
