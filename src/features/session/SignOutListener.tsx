"use client";

import { useEffect } from "react";
import { onSignOutElsewhere } from "./sign-out-channel";

/** Déconnexion dans un autre onglet : celui-ci se recharge, et n'affiche plus rien de réservé. */
export function SignOutListener() {
  useEffect(() => onSignOutElsewhere(() => window.location.reload()), []);
  return null;
}
