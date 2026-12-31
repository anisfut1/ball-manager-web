"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { CodeInput } from "@/components/ui/CodeInput";
import { Field, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { PasswordField } from "@/features/account/PasswordField";
import { adoptPersonalLinks } from "./adopt-links";
import { ApiError } from "@/lib/api/errors";
import { requestPasswordReset, resendSignUpCode, signIn, signUp, verifySignUp } from "@/lib/api/accounts";
import { storeAccountSession } from "@/lib/account/client";

export type AccountAuthMode = "sign-in" | "sign-up";
export type AccountAuthStep = AccountAuthMode | "code" | "forgot" | "forgot-sent";

/** Titre et phrase de chaque étape, les mêmes partout. */
export const STEP_TEXT: Record<AccountAuthStep, { title: string; lead: (email: string) => string }> = {
  "sign-up": { title: "Crée ton compte", lead: () => "Un compte par personne. Parents : chacun peut avoir le sien" },
  "sign-in": { title: "Connecte-toi", lead: () => "Pour retrouver ton espace et celui de tes enfants" },
  code: { title: "Regarde tes emails", lead: (email) => `On a envoyé un code à 6 chiffres à ${email}` },
  forgot: { title: "Mot de passe oublié", lead: () => "On t'envoie un lien pour en choisir un nouveau" },
  "forgot-sent": { title: "Regarde tes emails", lead: (email) => `Si un compte existe pour ${email}, un lien pour choisir un nouveau mot de passe vient de partir` },
};

const SUBMIT_LABEL = { "sign-in": "Se connecter", "sign-up": "Créer mon compte", code: "Valider le code", forgot: "Envoyer le lien" };
const BUSY_LABEL = { "sign-in": "Connexion…", "sign-up": "Création…", code: "Vérification…", forgot: "Envoi…" };

function messageOf(err: unknown, fallback: string): string {
  return err instanceof ApiError && err.status < 500 ? err.message : fallback;
}

/**
 * Connexion ou création de compte (email + mot de passe), même parcours que
 * l'app iOS. Création : un code à 6 chiffres arrive par email. Après succès,
 * la session est gardée sur ce navigateur puis `onAuthenticated` est appelé.
 */
export function AccountAuthForm({ clubSlug, initialMode = "sign-up", onAuthenticated, intro, onStep }: { clubSlug: string; initialMode?: AccountAuthMode; onAuthenticated: () => void | Promise<void>; intro?: string; /** L'écran porte le titre de l'étape ; sans cela, le formulaire l'écrit lui-même. */ onStep?: (step: AccountAuthStep, email: string) => void }) {
  const [step, setStep] = useState<AccountAuthStep>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Fermé pendant un envoi : la réponse tardive ne change plus le titre de l'écran.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const moveTo = (next: AccountAuthStep) => {
    if (!mounted.current) return;
    if (next === "code") setCode("");
    setStep(next);
    onStep?.(next, email.trim());
  };

  function go(next: AccountAuthStep) {
    if (busy) return;
    setError(null);
    setInfo(null);
    moveTo(next);
  }

  async function finish(session: Awaited<ReturnType<typeof signIn>>) {
    await storeAccountSession(clubSlug, session, { notify: false });
    await adoptPersonalLinks(clubSlug).catch(() => undefined);
    await onAuthenticated();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (step === "sign-in") {
        try {
          await finish(await signIn(email.trim(), password));
        } catch (err) {
          if (err instanceof ApiError && err.code === "EMAIL_NOT_CONFIRMED") {
            moveTo("code");
            await resendSignUpCode(email.trim(), clubSlug);
            setInfo("Ton adresse n'est pas encore vérifiée : on vient de t'envoyer un code.");
            return;
          }
          throw err;
        }
      } else if (step === "sign-up") {
        await signUp(email.trim(), password, clubSlug);
        moveTo("code");
      } else if (step === "code") {
        await finish(await verifySignUp(email.trim(), code.trim(), password));
      } else if (step === "forgot") {
        await requestPasswordReset(email.trim(), clubSlug);
        moveTo("forgot-sent");
      }
    } catch (err) {
      // Code refusé : les cases se vident pour le suivant. Panne : il reste.
      if (step === "code" && err instanceof ApiError && err.status < 500) setCode("");
      setError(messageOf(err, "Impossible pour le moment. Réessaie dans un instant."));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy || resending) return;
    setResending(true);
    setError(null);
    setInfo(null);
    try {
      await resendSignUpCode(email.trim(), clubSlug);
      setCode("");
      setInfo("Nouveau code envoyé. Pense à regarder dans les indésirables.");
    } catch (err) {
      setError(messageOf(err, "Le code n'a pas pu être envoyé. Réessaie dans un instant."));
    } finally {
      setResending(false);
    }
  }

  const heading = onStep ? null : STEP_TEXT[step];
  const title = heading ? (
    <div>
      <h2 className="type-section text-foreground">{heading.title}</h2>
      <p className="text-reflow mt-1 text-[15px] leading-snug text-muted">{heading.lead(email.trim())}</p>
    </div>
  ) : null;

  if (step === "forgot-sent") {
    return (
      <div className="flex flex-col gap-4">
        {title}
        <div role="status" className="flex items-center gap-3">
          <Check aria-hidden className="size-5 shrink-0 text-success" />
          <span>
            <span className="block text-[15px] font-semibold text-foreground">Lien envoyé</span>
            <span className="block text-sm text-muted">Pense à regarder dans les indésirables</span>
          </span>
        </div>
        <Button size="lg" onClick={() => go("sign-in")}>
          Revenir à la connexion
        </Button>
      </div>
    );
  }

  const emailField = (
    <Field label="Adresse email" required>
      {(props) => <Input {...props} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@exemple.fr" variant="soft" />}
    </Field>
  );
  const choosing = step === "sign-in" || step === "sign-up";
  const link = "min-h-11 text-[15px] font-medium text-muted transition-colors hover:text-foreground";

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {choosing ? (
        <ChoiceSegments
          label="Compte"
          value={step}
          onChange={go}
          items={[
            { value: "sign-up", label: "Créer un compte" },
            { value: "sign-in", label: "J'ai un compte" },
          ]}
        />
      ) : (
        title
      )}

      {intro && choosing ? <p className="text-reflow text-[15px] leading-snug text-muted">{intro}</p> : null}

      {step === "code" ? (
        <Field label="Code reçu par email" required>
          {(props) => <CodeInput {...props} value={code} onChange={setCode} autoFocus />}
        </Field>
      ) : (
        <>
          {emailField}
          {step === "forgot" ? null : (
            <PasswordField
              label="Mot de passe"
              name="password"
              value={password}
              onChange={setPassword}
              autoComplete={step === "sign-up" ? "new-password" : "current-password"}
              hint={step === "sign-up" ? "8 caractères minimum" : undefined}
            />
          )}
        </>
      )}

      {info ? (
        <Notice tone="info" live>
          {info}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="danger" live>
          {error}
        </Notice>
      ) : null}

      <Button type="submit" variant="primary" size="lg" loading={busy} className="mt-1 w-full" disabled={step === "code" ? code.length !== 6 : step === "forgot" ? !email.trim() : !email.trim() || !password}>
        {(busy ? BUSY_LABEL : SUBMIT_LABEL)[step]}
      </Button>

      {step === "sign-in" ? (
        <button type="button" onClick={() => go("forgot")} className={link}>
          Mot de passe oublié ?
        </button>
      ) : null}
      {step === "code" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 px-1">
            <button type="button" onClick={() => go("sign-up")} className={link}>
              Changer d&apos;adresse
            </button>
            <button type="button" onClick={() => void resend()} disabled={resending} className={link}>
              {resending ? "Envoi…" : "Renvoyer le code"}
            </button>
          </div>
          <p className="text-center text-sm text-muted">Rien reçu ? Pense à regarder dans les indésirables</p>
        </>
      ) : null}
      {step === "forgot" ? (
        <button type="button" onClick={() => go("sign-in")} className={link}>
          Revenir à la connexion
        </button>
      ) : null}
    </form>
  );
}
