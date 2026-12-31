import "server-only";
import { cache } from "react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Identité minimale d'une requête authentifiée (tirée des claims JWT vérifiés). */
export interface ServerAuth {
  accessToken: string;
  /** Fin de validité du jeton (`exp` du JWT, en secondes). */
  exp: number;
  userId: string;
  email: string | null;
}

/**
 * Authentification de la requête serveur courante, résolue UNE SEULE FOIS
 * (`cache()` React : portée = une requête, jamais partagée entre requêtes ni
 * entre utilisateurs). Avant le LOT-01, chaque `api.*` rappelait `getUser()`
 * (un aller-retour réseau vers Supabase Auth) : 9 appels pour un tableau de
 * bord admin. Voir docs/migration/06-adr/ADR-001-auth-une-resolution-par-requete.md.
 *
 * `getClaims()` vérifie l'expiration ET la signature du JWT : localement
 * (JWKS en cache) avec des clés de signature asymétriques, sinon il retombe
 * lui-même sur `getUser()` côté Supabase — jamais moins sûr que l'ancien
 * `getUser()` systématique, jamais plus d'un appel réseau par requête.
 * ball-manager-back revalide de toute façon le JWT à chaque appel.
 *
 * `unavailable` : Supabase n'a pas répondu, on ne sait donc pas si la session est encore bonne.
 */
export const readServerAuth = cache(async (): Promise<{ auth: ServerAuth | null; unavailable: boolean }> => {
  const supabase = await createServerSupabaseClient();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  if (!session) return { auth: null, unavailable: isAuthRetryableFetchError(sessionError) };

  const { data, error } = await supabase.auth.getClaims(session.access_token);
  if (error || !data) return { auth: null, unavailable: isAuthRetryableFetchError(error) };

  const email = data.claims.email;
  return { auth: { accessToken: session.access_token, exp: data.claims.exp, userId: data.claims.sub, email: typeof email === "string" ? email : null }, unavailable: false };
});

export async function getServerAuth(): Promise<ServerAuth | null> {
  return (await readServerAuth()).auth;
}

/** Jeton d'accès Supabase pour un appel ball-manager-back depuis un Server Component / Server Action (§8 de la demande). */
export async function getServerAccessToken(): Promise<string | null> {
  return (await getServerAuth())?.accessToken ?? null;
}
