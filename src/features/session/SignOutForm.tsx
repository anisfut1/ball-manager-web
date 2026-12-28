"use client";

import type { ReactNode } from "react";
import { signOutAction } from "@/server/actions/auth";
import { closeClubSession, closeLicenseeSessions } from "./sign-out";
import { announceSignOut } from "./sign-out-channel";

/**
 * « Se déconnecter » de l'espace club et de la plateforme : ferme TOUT le site
 * sur ce navigateur. `children` contient le bouton (`type="submit"`).
 */
export function SignOutForm({ clubSlugs, children }: { clubSlugs: readonly string[]; children: ReactNode }) {
  return (
    <form
      action={async () => {
        await closeLicenseeSessions(clubSlugs).catch(() => undefined);
        // Fermée avant de prévenir : un onglet rechargé trop tôt se croirait encore connecté.
        await closeClubSession();
        announceSignOut();
        await signOutAction();
      }}
    >
      {children}
    </form>
  );
}
