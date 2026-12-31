"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onSignOutElsewhere } from "./sign-out-channel";

/** Espace club : déconnexion dans un autre onglet, celui-ci repart vers la connexion et n'affiche plus rien de réservé. */
export function SignOutListener() {
  const router = useRouter();
  useEffect(() => onSignOutElsewhere(() => router.refresh()), [router]);
  return null;
}
