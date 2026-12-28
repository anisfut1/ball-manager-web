"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { usePublicIdentity } from "./PublicIdentityProvider";

/**
 * Remet la page d'accord avec l'en-tête. Le serveur a rendu la page pour
 * `viewer` ; le navigateur peut en savoir plus ensuite :
 *  - session du compte expirée, renouvelée par le navigateur : la page a été
 *    rendue pour un visiteur, on la redemande une fois ;
 *  - déconnexion : les noms complets doivent disparaître de l'écran.
 */
export function PublicSessionSync() {
  const { identity, viewer } = usePublicIdentity();
  const router = useRouter();
  const signedIn = Boolean(identity);
  const wasSignedIn = useRef(false);
  const renderedForMember = viewer?.isMember ?? true;

  useEffect(() => {
    const signedOut = wasSignedIn.current && identity === null;
    const justSignedIn = !wasSignedIn.current && signedIn;
    if (identity !== undefined) wasSignedIn.current = signedIn;
    if (signedOut || (justSignedIn && !renderedForMember)) router.refresh();
  }, [identity, signedIn, renderedForMember, router]);

  return null;
}
