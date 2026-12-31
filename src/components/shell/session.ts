import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { api } from "@/lib/api/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { MeDto } from "@/lib/api/me";
import type { ShellUser } from "./types";

export interface ShellIdentity {
  user: ShellUser;
  isPlatformAdmin: boolean;
  /** Clubs où le compte suit une fiche validée. Vide si l'API ne le dit pas encore (version précédente). */
  licenseeSlugs: string[];
}

/** « Mon espace licencié » : le club affiché s'il y suit une fiche, sinon le premier. `undefined` : pas d'entrée au menu. */
export function licenseeHref({ licenseeSlugs }: Pick<ShellIdentity, "licenseeSlugs">, currentSlug?: string): string | undefined {
  const slug = licenseeSlugs.find((candidate) => candidate === currentSlug) ?? licenseeSlugs[0];
  return slug ? `/public/${slug}/accueil` : undefined;
}

/**
 * Identité affichée dans le shell : `GET /v1/me` (displayName +
 * isPlatformAdmin, résolus par ball-manager-back). Repli sur l'email de la
 * session si l'appel échoue — le shell ne doit jamais faire tomber la page.
 */
export const getShellIdentity = cache(async (): Promise<ShellIdentity> => {
  try {
    const me = await api.me();
    return {
      user: { displayName: me.displayName?.trim() || me.email || "Utilisateur", email: me.email },
      isPlatformAdmin: me.isPlatformAdmin,
      licenseeSlugs: (me.licenseeClubs as MeDto["licenseeClubs"] | undefined)?.filter((club) => club.status === "active").map((club) => club.slug) ?? [],
    };
  } catch (error) {
    unstable_rethrow(error); // redirection /login sur 401 : ne jamais l'avaler
    const user = await getCurrentUser();
    return { user: { displayName: user?.email ?? "Utilisateur", email: user?.email ?? null }, isPlatformAdmin: false, licenseeSlugs: [] };
  }
});
