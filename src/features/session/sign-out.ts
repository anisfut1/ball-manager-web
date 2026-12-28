import { signOutAccount } from "@/lib/account/client";
import { dropSessionTokens } from "@/lib/public-session/client";
import { clearDeviceTokens, clearStoredPublicToken } from "@/lib/publicToken";
import { closeClubSessionAction } from "@/server/actions/auth";

/** Ferme la session de l'espace club de ce navigateur. Hors ligne ou en panne : ne bloque pas le reste de la déconnexion. */
export async function closeClubSession(): Promise<void> {
  await closeClubSessionAction().catch(() => undefined);
}

/**
 * Ferme les sessions de l'espace licencié : le compte, puis l'ancien lien
 * personnel de chaque club. Le cookie du compte vaut pour tous les clubs :
 * sans club connu (espace plateforme), n'importe quel nom valide convient.
 */
export async function closeLicenseeSessions(clubSlugs: readonly string[]): Promise<void> {
  for (const slug of clubSlugs) {
    clearStoredPublicToken(slug);
    clearDeviceTokens(slug);
  }
  await Promise.all([signOutAccount(clubSlugs[0] ?? "club"), ...clubSlugs.map((slug) => dropSessionTokens(slug))]);
}
