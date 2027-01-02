"use client";

import { useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { AccountLayout } from "./AccountLayout";
import { apiFetch, ApiError } from "@/lib/api/client";

/** Mot de passe oublié : POST /v1/account/password-reset (réponse identique que le compte existe ou non). */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await apiFetch("/v1/account/password-reset", { method: "POST", body: { email: email.trim() } });
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "La demande n'a pas pu partir. Réessaie dans un instant.");
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <AccountLayout title="Regarde tes emails" lead={`Si un compte existe pour ${sentTo}, un lien pour choisir un nouveau mot de passe vient de partir`}>
        <div className="flex flex-col gap-4">
          <Notice tone="success" icon={<MailCheck />} title="Lien envoyé" live>
            Pas reçu d&apos;ici quelques minutes ? Regarde dans les indésirables.
          </Notice>
          <ButtonLink href="/login" size="lg">
            Revenir à la connexion
          </ButtonLink>
        </div>
      </AccountLayout>
    );
  }

  return (
    <AccountLayout title="Mot de passe oublié" lead="On t'envoie un lien pour en choisir un nouveau">
    <form onSubmit={submit} className="flex w-full flex-col gap-4">
      <Field label="Adresse email" required>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" inputMode="email" placeholder="vous@club.fr" value={email} onChange={(e) => setEmail(e.target.value)} variant="soft" />}
      </Field>
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={pending} disabled={!email.trim()} className="w-full">
        {pending ? "Envoi…" : "Envoyer le lien"}
      </Button>
      <ButtonLink href="/login" variant="ghost">
        Revenir à la connexion
      </ButtonLink>
    </form>
    </AccountLayout>
  );
}
