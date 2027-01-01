import { isAuthRetryableFetchError, type EmailOtpType, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/types/database";
import { PASSWORD_MIN_LENGTH } from "./password";

export const loginCredentialsSchema = z.object({
  email: z.string().trim().min(1, "Email requis").email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export type LoginCredentials = z.infer<typeof loginCredentialsSchema>;

export type AuthActionResult = { error: string | null };

/**
 * Logique de connexion, indépendante de Next.js (Server Action) et testable
 * avec un client Supabase simulé. Ne fait pas de redirection : c'est au
 * point d'entrée (Server Action) de décider de la navigation après coup.
 */
export async function signInWithPassword(
  supabase: SupabaseClient<Database>,
  credentials: LoginCredentials,
): Promise<AuthActionResult> {
  const parsed = loginCredentialsSchema.safeParse(credentials);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Identifiants invalides" };
  }

  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: "Email ou mot de passe incorrect" };
  }

  return { error: null };
}

/**
 * Portée `local` : ce navigateur seulement. La portée par défaut fermerait
 * aussi l'app du téléphone. La session est effacée d'ici avant tout appel
 * réseau ; Supabase en panne ne la garde donc pas.
 */
export async function signOut(supabase: SupabaseClient<Database>): Promise<AuthActionResult> {
  const { error } = await supabase.auth.signOut({ scope: "local" });
  return { error: error ? "La déconnexion n'a pas abouti. À réessayer." : null };
}

const choosePasswordSchema = z.object({
  tokenHash: z.string().min(1),
  type: z.custom<EmailOtpType>((value) => typeof value === "string" && value !== ""),
  password: z.string().min(PASSWORD_MIN_LENGTH),
  /** Le lien a déjà été vérifié par un essai précédent (il ne sert qu'une fois). */
  verified: z.boolean(),
  /** Licencié : sa session doit vivre dans `bm_account`, pas dans celle ouverte par le lien. Il se connecte ensuite avec son nouveau mot de passe. */
  closeAfter: z.boolean(),
});

export type ChoosePasswordInput = z.infer<typeof choosePasswordSchema>;
export type ChoosePasswordResult = { status: "done" } | { status: "expired" } | { status: "refused"; reason: "same" | "other" };

/** Vérifie le lien, puis enregistre le mot de passe. */
export async function choosePassword(supabase: SupabaseClient<Database>, input: ChoosePasswordInput): Promise<ChoosePasswordResult> {
  const parsed = choosePasswordSchema.safeParse(input);
  if (!parsed.success) return { status: "expired" };
  const { tokenHash, type, password, verified, closeAfter } = parsed.data;

  if (!verified) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    // Panne : le lien est peut-être bon, ne pas en faire demander un autre.
    if (isAuthRetryableFetchError(error)) throw error;
    if (error) return { status: "expired" };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "refused", reason: error.message.toLowerCase().includes("different") ? "same" : "other" };
  if (closeAfter) await signOut(supabase);
  return { status: "done" };
}
