"use client";

import { CSRF_HEADER } from "@/lib/public-session/policy";
import { ApiUnreachableError } from "./errors";

/** Une seule demande à la fois : les appels partis ensemble partagent la réponse. Rien n'est gardé après, pour ne jamais servir la session d'un compte précédent. */
let pending: Promise<string | null> | null = null;

/**
 * Jeton d'accès de l'espace club, pour un appel ball-manager-back depuis un Client Component. Demandé au site
 * (`/api/session`), qui renouvelle la session au passage si besoin. `null` : plus de session. Site injoignable : erreur,
 * jamais prise pour une déconnexion.
 */
export function getBrowserAccessToken(): Promise<string | null> {
  pending ??= request().finally(() => {
    pending = null;
  });
  return pending;
}

async function request(): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch("/api/session", { headers: { [CSRF_HEADER]: "1" }, credentials: "same-origin", cache: "no-store" });
    if (response.ok) return ((await response.json()) as { accessToken: string }).accessToken;
  } catch (error) {
    throw new ApiUnreachableError(error);
  }
  if (response.status === 401) return null;
  throw new ApiUnreachableError(new Error(`/api/session : ${response.status}`));
}

/** Ferme la session de l'espace club de ce navigateur. */
export async function closeBrowserSession(): Promise<void> {
  await fetch("/api/session", { method: "DELETE", headers: { [CSRF_HEADER]: "1" }, credentials: "same-origin" });
}
