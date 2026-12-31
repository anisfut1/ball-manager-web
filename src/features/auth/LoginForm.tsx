"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { forgetCachedAccount, setIgnoreClubSession } from "@/lib/account/client";
import { signInAction } from "@/server/actions/auth";
import type { AuthActionResult } from "@/lib/auth/service";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PasswordField } from "@/features/account/PasswordField";
import { Notice } from "@/components/ui/Notice";

const initialState: AuthActionResult = { error: null };

export function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const [state, formAction, isPending] = useActionState(signInAction, initialState);
  // Gardés après un refus : React vide un formulaire envoyé.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} onSubmit={() => {
        setIgnoreClubSession(false);
        forgetCachedAccount();
      }} className="flex w-full flex-col gap-4">
      {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
      <Field label="Adresse email" required>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" inputMode="email" placeholder="vous@club.fr" value={email} onChange={(e) => setEmail(e.target.value)} variant="soft" />}
      </Field>

      <PasswordField label="Mot de passe" name="password" value={password} onChange={setPassword} autoComplete="current-password" />

      {state.error ? (
        <Notice tone="danger" live>
          {state.error}
        </Notice>
      ) : null}

      <Button type="submit" variant="primary" size="lg" loading={isPending} className="mt-1 w-full">
        {isPending ? "Connexion…" : "Se connecter"}
      </Button>
      <Link href="/mot-de-passe-oublie" className="inline-flex min-h-11 items-center self-center text-[15px] font-medium text-muted hover:text-foreground">
        Mot de passe oublié ?
      </Link>
    </form>
  );
}
