"use client";

import type { ReactNode } from "react";
import { leaveClubSpace } from "./sign-out";

/**
 * « Se déconnecter » de l'espace club et de la plateforme : ferme TOUT le site
 * sur ce navigateur. `children` contient le bouton (`type="submit"`).
 */
export function SignOutForm({ clubSlugs, children }: { clubSlugs: readonly string[]; children: ReactNode }) {
  return (
    <form action={() => leaveClubSpace(clubSlugs)}>{children}</form>
  );
}
