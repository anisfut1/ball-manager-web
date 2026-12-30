import type { components } from "./generated/schema";

/**
 * État de connexion d'une page publique, lu par le serveur (`getPublicViewer`).
 * `clubSession` : l'espace club est déjà ouvert sur ce navigateur ; sinon, le
 * compte peut l'ouvrir (`openClubSpaceAction`) si `clubAccess`.
 */
export type PublicViewer = components["schemas"]["PublicViewer"] & { clubSession: boolean };

export const VISITOR: PublicViewer = { isMember: false, account: null, isPending: false, clubAccess: false, isClubAdmin: false, clubSession: false };
