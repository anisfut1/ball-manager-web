/**
 * App mobile Ball Manager (ball-manager-app, docs/MOBILE_WEB_SUPPORT.md). Valeurs PUBLIQUES
 * (publiées par Apple dans le fichier AASA et dans l'App Store) : jamais un
 * secret ici. Surchargeables par variable d'environnement.
 */
export const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID || "fr.ballmanager.app";

/** Team ID Apple Developer du compte Ball Manager (fourni le 2026-10-11). */
export const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID || "YFZ72KY47V";

/** Identifiant de la fiche App Store (publique depuis décembre 2026). */
export const APP_STORE_ID = "6821315658";

/** Fiches publiques de l'app (iPhone et Android), les mêmes adresses que dans ball-manager-app (`src/features/app-update/app-update.ts`). */
export const STORE_URL = {
  ios: `https://apps.apple.com/app/id${APP_STORE_ID}`,
  android: "https://play.google.com/store/apps/details?id=fr.ballmanager.app",
} as const;

/** Schéma de rappel de la connexion depuis Safari (ASWebAuthenticationSession) — jamais une autre destination. */
export const IOS_AUTH_CALLBACK = `${IOS_BUNDLE_ID}://auth/callback`;

/**
 * Familles de chemins capturées par l'app (Universal Links). Exclues : espace
 * club `/c/*`, plateforme, connexion par compte, routes techniques, la page
 * de connexion de l'app elle-même (ouverte DANS Safari) et la session web.
 */
export const UNIVERSAL_LINK_COMPONENTS = [
  { "/": "/public/*/session", exclude: true, comment: "Session web (technique)" },
  { "/": "/public/*/auth/*", exclude: true, comment: "Connexion de l'app : reste dans Safari" },
  { "/": "/public/*/manifest.webmanifest", exclude: true, comment: "PWA" },
  { "/": "/public/*/matchs/reservation-salle", exclude: true, comment: "Outil du coordinateur : l'app 1.0 le prendrait pour la fiche d'un match" },
  { "/": "/public/*", comment: "Espace club par lien personnel : accueil, matchs, convocations, planning, équipes, dérogations, tables" },
  { "/": "/open/*", comment: "Réservé aux liens courts (open.ball-manager.fr, à valider)" },
];

export function appleAppSiteAssociation(teamId: string = APPLE_TEAM_ID, bundleId: string = IOS_BUNDLE_ID) {
  if (!/^[A-Z0-9]{10}$/.test(teamId)) return null;
  return {
    applinks: {
      details: [{ appIDs: [`${teamId}.${bundleId}`], components: UNIVERSAL_LINK_COMPONENTS }],
    },
  };
}
