import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signInWithPassword, signOut, choosePassword } from "./service";
import type { Database } from "@/types/database";

function createMockSupabase(overrides?: { signInError?: { message: string }; signOutError?: { message: string } }) {
  return {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({
        data: {},
        error: overrides?.signInError ?? null,
      }),
      signOut: vi.fn().mockResolvedValue({ error: overrides?.signOutError ?? null }),
    },
  } as unknown as SupabaseClient<Database>;
}

describe("signInWithPassword", () => {
  it("rejette un email invalide sans appeler Supabase", async () => {
    const supabase = createMockSupabase();

    const result = await signInWithPassword(supabase, { email: "pas-un-email", password: "secret123" });

    expect(result.error).toBe("Email invalide");
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("rejette un mot de passe vide sans appeler Supabase", async () => {
    const supabase = createMockSupabase();

    const result = await signInWithPassword(supabase, { email: "coach@scsete-basket.fr", password: "" });

    expect(result.error).toBe("Mot de passe requis");
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("appelle Supabase avec des identifiants valides et ne remonte pas d'erreur en cas de succès", async () => {
    const supabase = createMockSupabase();

    const result = await signInWithPassword(supabase, {
      email: "coach@scsete-basket.fr",
      password: "secret123",
    });

    expect(result.error).toBeNull();
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "coach@scsete-basket.fr",
      password: "secret123",
    });
  });

  it("renvoie un message générique (pas de détail Supabase) si l'authentification échoue", async () => {
    const supabase = createMockSupabase({ signInError: { message: "Invalid login credentials" } });

    const result = await signInWithPassword(supabase, {
      email: "coach@scsete-basket.fr",
      password: "mauvais-mot-de-passe",
    });

    expect(result.error).toBe("Email ou mot de passe incorrect");
  });
});

describe("signOut", () => {
  it("ne renvoie pas d'erreur en cas de succès", async () => {
    const supabase = createMockSupabase();

    const result = await signOut(supabase);

    expect(result.error).toBeNull();
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  it("renvoie un message d'erreur si la déconnexion échoue côté Supabase", async () => {
    const supabase = createMockSupabase({ signOutError: { message: "network error" } });

    const result = await signOut(supabase);

    expect(result.error).toBe("La déconnexion n'a pas abouti. À réessayer.");
  });

  it("seulement ce navigateur : l'app du téléphone reste connectée", async () => {
    const supabase = createMockSupabase();
    await signOut(supabase);
    expect(vi.mocked(supabase.auth.signOut).mock.calls).toEqual([[{ scope: "local" }]]);
  });
});

describe("choosePassword", () => {
  const client = (errors: { verify?: string; update?: string } = {}) => {
    const error = (message?: string) => ({ error: message ? { message } : null });
    const auth = { verifyOtp: vi.fn().mockResolvedValue(error(errors.verify)), updateUser: vi.fn().mockResolvedValue(error(errors.update)), signOut: vi.fn().mockResolvedValue({ error: null }) };
    return { auth, supabase: { auth } as never };
  };
  const input = { tokenHash: "h", type: "recovery" as const, password: "motdepasse1", verified: false, closeAfter: false };

  it("vérifie le lien, enregistre, et garde la session de l'espace club", async () => {
    const { auth, supabase } = client();
    expect(await choosePassword(supabase, input)).toEqual({ status: "done" });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "h", type: "recovery" });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("licencié : la session du lien est fermée, sur ce navigateur seulement", async () => {
    const { auth, supabase } = client();
    await choosePassword(supabase, { ...input, closeAfter: true });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("lien expiré, ou demande mal formée : aucun mot de passe enregistré", async () => {
    const { auth, supabase } = client({ verify: "expired" });
    expect(await choosePassword(supabase, input)).toEqual({ status: "expired" });
    expect(await choosePassword(supabase, { ...input, password: "court", verified: true })).toEqual({ status: "expired" });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("second essai : le lien n'est pas vérifié deux fois ; même mot de passe signalé", async () => {
    const { auth, supabase } = client({ update: "New password should be different from the old password." });
    expect(await choosePassword(supabase, { ...input, verified: true })).toEqual({ status: "refused", reason: "same" });
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});
