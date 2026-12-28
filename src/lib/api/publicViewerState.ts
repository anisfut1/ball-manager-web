import type { components } from "./generated/schema";

/**
 * État de connexion d'une page publique, lu par le serveur (`getPublicViewer`).
 * `clubAccess` : l'espace club s'ouvre sans se reconnecter.
 */
export type PublicViewer = components["schemas"]["PublicViewer"];

export const VISITOR: PublicViewer = { isMember: false, account: null, isPending: false, clubAccess: false, isClubAdmin: false };
