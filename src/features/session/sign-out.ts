import { signOutAccount } from "@/lib/account/client";
import { forgetHomeClub } from "@/features/public/known-cookie";
import { dropSessionTokens } from "@/lib/public-session/client";
import { clearDeviceTokens, clearStoredPublicToken } from "@/lib/publicToken";
import { closeBrowserSession } from "@/lib/api/auth.browser";
import { announceSignOut } from "./sign-out-channel";

/** Ferme la session de l'espace club de ce navigateur. Hors ligne ou en panne : ne bloque pas le reste de la déconnexion. */
export async function closeClubSession(): Promise<void> {
  await closeBrowserSession().catch(() => undefined);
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
  forgetHomeClub();
  await Promise.all([signOutAccount(clubSlugs[0] ?? "club"), ...clubSlugs.map((slug) => dropSessionTokens(slug))]);
}

/**
 * Ferme TOUT le site sur ce navigateur, puis prévient les autres onglets (prévenus trop tôt, ils se croiraient encore
 * connectés) et ouvre la connexion. Rechargement complet : rien de l'espace club ne reste en mémoire.
 */
export async function leaveClubSpace(clubSlugs: readonly string[]): Promise<void> {
  await closeLicenseeSessions(clubSlugs).catch(() => undefined);
  await closeClubSession();
  announceSignOut();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet voulu, voir ci-dessus
  window.location.assign("/login");
}
