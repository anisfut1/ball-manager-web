"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onSignOutElsewhere } from "@/features/session/sign-out-channel";
import { usePublicIdentity } from "./PublicIdentityProvider";
import { refreshOnce } from "./refresh-once";

/**
 * Remet la page d'accord avec ce que le navigateur vient d'apprendre :
 *  - compte reconnu ou renouvelé après le rendu : on redemande la page ;
 *  - état inconnu du serveur et personne ici : on redemande, pour afficher « Se connecter » ;
 *  - déconnexion, ici (`signOuts`, compté une fois les sessions VRAIMENT fermées) ou dans un autre onglet.
 */
export function PublicSessionSync() {
  const { identity, account, viewer, signOuts, signedOutElsewhere } = usePublicIdentity();
  const router = useRouter();
  const checked = identity !== undefined && account !== undefined;
  const missingOnServer = checked && (viewer === null || (Boolean(identity) && !viewer.isMember) || (Boolean(account) && !viewer.account));

  // Le serveur voyait un compte que le navigateur n'a plus (session fermée ailleurs, révoquée) : on lui redemande.
  const missingHere = checked && !account && Boolean(viewer?.account);

  useEffect(() => {
    if (missingOnServer || missingHere) refreshOnce(() => router.refresh());
  }, [missingOnServer, missingHere, router]);

  useEffect(() => {
    if (signOuts > 0) router.refresh();
  }, [signOuts, router]);

  useEffect(
    () =>
      onSignOutElsewhere(() => {
        signedOutElsewhere();
        router.refresh();
      }),
    [signedOutElsewhere, router],
  );

  return null;
}
