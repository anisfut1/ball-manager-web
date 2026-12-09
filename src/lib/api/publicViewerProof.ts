import type { ApiRequestInit } from "./client";

/**
 * Preuve d'appartenance au club d'un visiteur des pages publiques rendues
 * côté serveur. Module PUR (aucun cookie ici) : la lecture est dans
 * `publicViewer.ts`. `present` vaut vrai dès qu'une preuve est envoyée — il ne
 * dit PAS que le back l'a acceptée (il renvoie la version réduite sinon).
 */
export interface PublicViewerProof {
  accessToken: string | null;
  headers: Record<string, string>;
  present: boolean;
}

/** Options `apiFetch` portant la preuve ; aucune option pour un visiteur anonyme. */
export function viewerInit(viewer?: PublicViewerProof): Pick<ApiRequestInit, "accessToken" | "headers"> {
  if (!viewer?.present) return {};
  return { accessToken: viewer.accessToken, headers: viewer.headers };
}
