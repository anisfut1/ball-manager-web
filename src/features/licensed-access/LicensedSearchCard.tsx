"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { PersonAvatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import { ApiError } from "@/lib/api/client";
import { searchPublicLicencies, sendAccessRequest, type PublicLicencieMatch, type PublicLinkTarget } from "@/lib/api/publicTables";
import { LicensedAccountPending, LicensedRequestSent } from "./LicensedAccessSuccess";
import { AccountAuthForm, type AccountAuthStep } from "@/features/accounts/AccountAuthForm";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getAccountAccessToken } from "@/lib/account/client";
import { linkLicencie } from "@/lib/api/accounts";
import { LicensedNoResult, LicensedResultsSkeleton, LicensedSearchResults, licencieDisplayName } from "./LicensedSearchResults";

type Step =
  | { kind: "search" }
  | { kind: "confirm"; licencie: PublicLicencieMatch }
  | { kind: "pending"; licencie: PublicLicencieMatch }
  | { kind: "request" }
  | { kind: "request-sent" };

/** Où en est la personne : l'écran qui porte la carte en tire son titre et les étapes. */
export type LicensedStage = { kind: "search" | "request" | "done" } | { kind: "account"; firstName: string; auth: AccountAuthStep | null; email: string };

type Feedback = { tone: "danger" | "warning" | "info"; message: string } | null;

/** Titre et phrase de « Prévenir le club », portés par l'écran ou par la carte. */
export const REQUEST_TEXT = { title: "Prévenir le club", lead: "Un administrateur ajoute ou corrige ta fiche, puis te répond" };

/** Prénom + nom : au moins 2 mots d'au moins 2 lettres (même règle que l'API). */
export function looksLikeFullName(value: string): boolean {
  return value.split(/[\s\-']+/).filter((w) => w.replace(/[^\p{L}]/gu, "").length >= 2).length >= 2;
}

/** Erreur de recherche lisible : les refus explicites du serveur (4xx) restent, le reste devient un message neutre. */
function searchErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status >= 400 && err.status < 500) return err.message;
  return "Recherche indisponible pour le moment";
}

/**
 * Cœur de l'accès licencié (même parcours pour tous les modules) : prénom +
 * nom, dans n'importe quel ordre et fautes tolérées (côté API, au plus 5
 * fiches prénom + initiale) → « C'est moi / mon enfant » → connexion ou
 * création de compte (email + mot de passe) → rattachement : actif si
 * l'adresse vérifiée est connue du club, sinon validé par un administrateur.
 * Chaque parent peut avoir son propre compte sur le même licencié.
 * Introuvable : « Prévenir le club » écrit aux administrateurs.
 *
 * `variant="bare"` : sans carte, posé dans une feuille (« Ajouter un enfant »).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- `returnTo` : gardé pour les appelants (modules), la connexion par compte ramène sur la page courante.
export function LicensedSearchCard({ clubSlug, clubName, returnTo, variant = "card", autoFocus = true, onStage }: { clubSlug: string; clubName: string; returnTo: PublicLinkTarget; variant?: "card" | "bare"; autoFocus?: boolean; onStage?: (stage: LicensedStage) => void }) {
  const inputId = useId();
  const { account, refresh } = usePublicIdentity();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<PublicLicencieMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [step, setStepState] = useState<Step>({ kind: "search" });
  /** La fiche à l'écran : une réponse tardive ne rattache pas une personne abandonnée entre-temps. */
  const chosen = useRef<string | null>(null);
  const setStep = (next: Step) => {
    setStepState(next);
    chosen.current = next.kind === "confirm" ? next.licencie.id : null;
    if (next.kind === "confirm") onStage?.({ kind: "account", firstName: next.licencie.firstName, auth: account ? null : "sign-up", email: "" });
    else onStage?.({ kind: next.kind === "search" || next.kind === "request" ? next.kind : "done" });
  };
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [requestEmail, setRequestEmail] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const outcomeRef = useRef<HTMLDivElement>(null);

  // Résultat, confirmation ou envoi : ramené à l'écran (sur mobile il tombe sous le pli).
  useEffect(() => {
    if (results === null && step.kind === "search") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    outcomeRef.current?.scrollIntoView?.({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [results, step.kind]);

  async function runSearch(event?: FormEvent) {
    event?.preventDefault();
    setHint(null);
    setSearchError(null);
    if (!looksLikeFullName(search)) {
      setHint("Tape ton prénom et ton nom, par exemple « Léa Martin ».");
      return;
    }
    setSearching(true);
    try {
      setResults(await searchPublicLicencies(clubSlug, search.trim()));
    } catch (err) {
      setResults(null);
      setSearchError(searchErrorMessage(err));
    } finally {
      setSearching(false);
    }
  }

  function backToSearch() {
    setFeedback(null);
    setStep({ kind: "search" });
  }

  /** Rattache le licencié choisi au compte connecté. */
  async function link(licencie: PublicLicencieMatch) {
    setSending(true);
    setFeedback(null);
    try {
      const accessToken = await getAccountAccessToken(clubSlug);
      if (!accessToken) {
        setFeedback({ tone: "warning", message: "Session expirée : reconnecte-toi." });
        refresh();
        return;
      }
      const result = await linkLicencie(clubSlug, accessToken, { licencieId: licencie.id });
      if (result.status === "active") refresh();
      else setStep({ kind: "pending", licencie });
    } catch (err) {
      setFeedback({ tone: "danger", message: err instanceof ApiError && err.status < 500 ? err.message : "Impossible pour le moment. Réessaie dans quelques minutes." });
    } finally {
      setSending(false);
    }
  }

  async function submitAccessRequest(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      await sendAccessRequest(clubSlug, { fullName: search.trim(), email: requestEmail.trim(), message: requestMessage.trim() || undefined });
      setStep({ kind: "request-sent" });
    } catch (err) {
      setFeedback({ tone: "danger", message: err instanceof ApiError && err.status < 500 ? err.message : "La demande n'a pas pu partir. Réessaie dans un instant." });
    } finally {
      setSending(false);
    }
  }

  /** L'écran porte les titres : la carte ne les répète pas. */
  const page = onStage !== undefined;
  let body;
  if (step.kind === "pending") {
    body = <LicensedAccountPending firstName={step.licencie.firstName} clubSlug={clubSlug} clubName={clubName} onBack={backToSearch} page={page} />;
  } else if (step.kind === "request-sent") {
    body = <LicensedRequestSent email={requestEmail.trim()} clubSlug={clubSlug} clubName={clubName} onBack={backToSearch} page={page} />;
  } else if (step.kind === "confirm") {
    const { licencie } = step;
    body = (
      <div className="licensed-rise flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <PersonAvatar name={licencieDisplayName(licencie)} size="md" />
          <p className="min-w-0 flex-1 truncate text-lg font-semibold tracking-[-0.02em] text-foreground">{licencieDisplayName(licencie)}</p>
          <button type="button" onClick={backToSearch} aria-label="Changer de nom" className="min-h-11 px-1 text-[15px] font-medium text-muted hover:text-foreground">
            Changer
          </button>
        </div>
        {account ? (
          <>
            <p className="text-[15px] leading-relaxed text-muted">
              Connecté avec <span className="font-medium text-foreground">{account.email}</span>. Ajoute {licencie.firstName} à ton compte (toi-même ou ton enfant).
            </p>
            {feedback ? (
              <Notice tone={feedback.tone} live>
                {feedback.message}
              </Notice>
            ) : null}
            <Button variant="primary" size="lg" loading={sending} className="w-full" onClick={() => void link(licencie)}>
              Ajouter {licencie.firstName} à mon compte
            </Button>
          </>
        ) : (
          <>
            <AccountAuthForm
              clubSlug={clubSlug}
              intro={page ? undefined : `Pour suivre ${licencie.firstName}. Parents : chacun peut avoir son propre compte.`}
              onStep={onStage ? (auth, email) => onStage({ kind: "account", firstName: licencie.firstName, auth, email }) : undefined}
              onAuthenticated={() => (chosen.current === licencie.id ? link(licencie) : refresh())}
            />
            {feedback ? (
              <Notice tone={feedback.tone} live>
                {feedback.message}
              </Notice>
            ) : null}
          </>
        )}
      </div>
    );
  } else if (step.kind === "request") {
    body = (
      <form onSubmit={submitAccessRequest} className="licensed-rise flex flex-col gap-4">
        {page ? null : (
          <div>
            <h2 className="type-section text-foreground">{REQUEST_TEXT.title}</h2>
            <p className="mt-1 text-[15px] leading-snug text-muted">{REQUEST_TEXT.lead}</p>
          </div>
        )}
        <Field label="Ton prénom et ton nom" required>
          {(props) => <Input {...props} variant="soft" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="name" />}
        </Field>
        <Field label="Ton adresse email" required hint="Pour que le club puisse te répondre">
          {(props) => <Input {...props} variant="soft" type="email" inputMode="email" autoComplete="email" value={requestEmail} onChange={(e) => setRequestEmail(e.target.value)} placeholder="prenom.nom@exemple.fr" />}
        </Field>
        <Field label="Message" optional hint="Ton équipe, ta catégorie… tout ce qui aide le club à te retrouver">
          {(props) => <Textarea {...props} variant="soft" rows={3} maxLength={500} value={requestMessage} onChange={(e) => setRequestMessage(e.target.value)} />}
        </Field>
        {feedback ? (
          <Notice tone={feedback.tone} live>
            {feedback.message}
          </Notice>
        ) : null}
        <Button type="submit" variant="primary" size="lg" loading={sending} disabled={!looksLikeFullName(search) || !requestEmail.trim()} className="w-full">
          Envoyer la demande
        </Button>
        <Button variant="ghost" onClick={backToSearch}>
          Revenir à la recherche
        </Button>
      </form>
    );
  } else {
    body = (
      <div className="flex flex-col gap-4">
        <form onSubmit={runSearch} className="flex flex-col gap-3" role="search">
          <label htmlFor={inputId} className="type-card block text-foreground">
            Ton prénom et ton nom
          </label>
          <span className="relative block">
            <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-subtle transition-colors" />
            <Input
              id={inputId}
              type="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setHint(null);
              }}
              placeholder="Ex. Léa Martin"
              autoComplete="name"
              autoCapitalize="words"
              spellCheck={false}
              autoFocus={autoFocus}
              aria-describedby={`${inputId}-help`}
              aria-invalid={hint ? true : undefined}
              variant="soft"
              className="pl-12 sm:text-base"
            />
          </span>
          <Button type="submit" variant="primary" size="lg" loading={searching} className="w-full">
            Rechercher
          </Button>
          <p id={`${inputId}-help`} className={cn("px-1 text-[13px] leading-snug", hint ? "font-medium text-warning" : "text-muted")} aria-live="polite">
            {hint ?? "Dans l'ordre que tu veux, une faute de frappe passe"}
          </p>
        </form>

        {searching ? <LicensedResultsSkeleton /> : null}

        {!searching && searchError ? (
          <div role="alert" className="licensed-rise flex flex-col gap-3">
            <p className="px-1 text-[15px] font-medium text-danger">{searchError}</p>
            <Button onClick={() => void runSearch()}>
              Réessayer
            </Button>
          </div>
        ) : null}

        {!searching && !searchError && results !== null ? (
          results.length > 0 ? (
            <LicensedSearchResults
              results={results}
              onChoose={(licencie) => {
                setFeedback(null);
                setStep({ kind: "confirm", licencie });
              }}
              onNotFound={() => setStep({ kind: "request" })}
            />
          ) : (
            <LicensedNoResult onNotFound={() => setStep({ kind: "request" })} />
          )
        ) : null}
      </div>
    );
  }

  const ended = step.kind === "pending" || step.kind === "request-sent";
  // Une feuille a le fond de la page : la carte blanche y porte aussi les champs gris.
  if (variant === "bare") return <div ref={outcomeRef} className={cn("scroll-mt-24", ended ? null : "surface-card p-5")}>{body}</div>;
  return (
    <div ref={outcomeRef} className={cn("relative w-full scroll-mt-24 scroll-mb-28", page && ended ? null : "rounded-[var(--radius-xl)] bg-surface-raised p-5 sm:p-7")}>
      {body}
    </div>
  );
}
