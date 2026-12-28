"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCOUNT_COOKIE, openAccount } from "@/lib/account/seal";
import { sessionEpoch, sessionSecret } from "@/lib/public-session/policy";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { signInWithPassword, signOut, type AuthActionResult } from "@/lib/auth/service";
import { safeRedirectPath } from "@/lib/auth/redirect";

/**
 * Server Actions : couche fine appelée par les formulaires. Toute la logique
 * vit dans `lib/auth/service.ts` (testable indépendamment de Next.js) ; ces
 * fonctions se contentent de brancher le client Supabase serveur et la
 * navigation.
 */
export async function signInAction(_prevState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const supabase = await createServerSupabaseClient();

  const result = await signInWithPassword(supabase, {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (result.error) {
    return result;
  }

  // Retour à la page demandée avant la connexion (ex. le PDF « Réservation salle » ouvert depuis l'app).
  redirect(safeRedirectPath(formData.get("redirectTo")));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await signOut(supabase);
  redirect("/login");
}

/** Ferme la session de l'espace club sans changer de page : déconnexion depuis une page publique. */
export async function closeClubSessionAction(): Promise<void> {
  await signOut(await createServerSupabaseClient());
}

/**
 * « Espace club » depuis l'espace licencié : la session du compte DEVIENT celle
 * de l'espace club (elle est déplacée, pas copiée : deux copies se feraient
 * fermer au premier renouvellement). L'espace licencié s'en sert ensuite.
 * Session refusée : page de connexion, avec retour prévu.
 */
export async function openClubSpaceAction(clubSlug: string): Promise<void> {
  const target = `/c/${encodeURIComponent(clubSlug)}/dashboard`;
  const secret = sessionSecret();
  const jar = await cookies();
  const account = secret ? openAccount(jar.get(ACCOUNT_COOKIE)?.value, secret, sessionEpoch()) : null;
  if (account) {
    const supabase = await createServerSupabaseClient();
    // Une session club d'un autre compte serait écrasée sans être fermée.
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    const { error } = await supabase.auth.setSession({ access_token: account.accessToken, refresh_token: account.refreshToken });
    if (error) redirect(`/login?redirectTo=${encodeURIComponent(target)}`);
    jar.set(ACCOUNT_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/public", maxAge: 0 });
  }
  redirect(target);
}
