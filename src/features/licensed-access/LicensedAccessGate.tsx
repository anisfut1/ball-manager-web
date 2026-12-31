"use client";

import { useId, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { ClubLogo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { LicensedAccessSteps } from "./LicensedAccessSteps";
import { LicensedSearchCard, REQUEST_TEXT, type LicensedStage } from "./LicensedSearchCard";
import { AccountUnreachable } from "@/features/accounts/AccountUnreachable";
import { AccountAuthForm, STEP_TEXT } from "@/features/accounts/AccountAuthForm";
import { licensedAccessModules, type LicensedAccessModuleId } from "./modules";

/**
 * Porte d'entrée commune de tous les espaces réservés aux licenciés (Mon
 * espace, Équipe, Planning, Entraînements, Tables de marque, Dérogations,
 * connexion de l'app). Identité : Ball Manager + club + module. Le club
 * vient du shell public (nom, logo, couleur via `--club-accent*`, déjà
 * rendue accessible) : rien n'est propre à un club ici.
 *
 * Un seul titre par étape, porté ici (`LicensedStage`). Mobile : titre, une
 * phrase, la carte, puis les étapes. Desktop : titre à gauche, carte à droite.
 */
export function LicensedAccessGate({ module, description, notice }: { module: LicensedAccessModuleId; description?: string; notice?: ReactNode }) {
  const { clubSlug, club, linkExpired, linksEnded, account, accountUnreachable, refresh } = usePublicIdentity();
  const [signingIn, setSigningIn] = useState(false);
  const [asked, setStage] = useState<LicensedStage>({ kind: "search" });
  // Connecté par « Se connecter », mais sans fiche ici : on revient à la recherche de son nom. En panne, le titre redevient celui de la page.
  const stage: LicensedStage = accountUnreachable ? { kind: "search" } : account && asked.kind === "account" && !asked.firstName ? { kind: "search" } : asked;
  const pendingOnly = account ? account.people.length > 0 && account.people.every((p) => p.status === "pending") : false;
  const config = licensedAccessModules[module];
  const titleId = useId();

  const heading = headingOf(stage, { title: config.title, lead: description ?? config.description });
  const done = stage.kind === "done";
  const current = stage.kind === "account" ? (stage.auth === "code" ? 3 : 2) : 1;

  return (
    <section aria-labelledby={done ? undefined : titleId} aria-label={done ? config.title : undefined} className="mx-auto grid w-full max-w-[1080px] py-2 sm:py-4 lg:min-h-[calc(100dvh-var(--topbar-height)-180px)] lg:content-center lg:py-12">
      <div className={cn("grid items-start gap-x-20 gap-y-6", done ? "mx-auto w-full max-w-md" : "[grid-template-areas:'hero'_'card'_'steps'] lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:grid-rows-[1fr_auto] lg:[grid-template-areas:'hero_card'_'steps_card']")}>
        {done ? null : (
          <div className="flex flex-col gap-3 self-end [grid-area:hero] lg:gap-4">
            {/* Le nom du club est déjà dans l'en-tête sur mobile. */}
            <span className="hidden min-w-0 items-center gap-2.5 lg:inline-flex">
              <ClubLogo name={club.name} src={club.logoUrl} size="sm" />
              <span className="truncate text-[15px] font-medium text-foreground">{club.name}</span>
            </span>
            {/* Le titre suit l'étape : dit aussi aux lecteurs d'écran. */}
            <div aria-live="polite" className="flex min-w-0 flex-col gap-2 lg:gap-4">
              <h1 id={titleId} className="type-title text-foreground lg:text-[4rem] lg:leading-[1.02]">
                {heading.title}
              </h1>
              <p className="text-reflow max-w-[40ch] text-[17px] leading-snug text-muted lg:text-xl">{heading.lead}</p>
            </div>
          </div>
        )}

        <div className={cn("licensed-rise flex min-w-0 flex-col gap-3", done ? null : "[grid-area:card] lg:self-center")} style={{ animationDelay: "60ms" }}>
          {linksEnded ? (
            <div role="alert">
              <Notice tone="info" title="Les liens personnels ne servent plus">
                On entre maintenant avec un compte. Retrouve ton nom ci-dessous : si ton email est connu du club, l&apos;accès est immédiat.
              </Notice>
            </div>
          ) : linkExpired ? (
            <div role="alert">
              <Notice tone="warning" title="Ton lien a expiré">
                Retrouve ton nom ci-dessous et connecte-toi avec ton compte, ou crée-le en une minute
              </Notice>
            </div>
          ) : null}
          {notice}
          {account && account.people.length === 0 ? (
            <Notice tone="info" title="Il ne manque que ta fiche">
              Tu es connecté·e avec {account.email}. Retrouve ton nom, ou celui de ton enfant, pour ouvrir ton espace licencié.
            </Notice>
          ) : null}
          {account && pendingOnly && !done ? (
            <Notice tone="info" title="Demande en cours de validation">
              Ton compte ({account.email}) attend la validation du club. Tu y auras accès dès qu&apos;un administrateur accepte.
            </Notice>
          ) : null}
          {accountUnreachable ? (
            <AccountUnreachable
              onRetry={() => {
                setSigningIn(false);
                setStage({ kind: "search" });
                refresh();
              }}
            />
          ) : signingIn && !account ? (
            <div className="w-full rounded-[var(--radius-xl)] bg-surface-raised p-5 sm:p-7">
              <AccountAuthForm clubSlug={clubSlug} initialMode="sign-in" onAuthenticated={refresh} onStep={(auth, email) => setStage({ kind: "account", firstName: "", auth, email })} />
            </div>
          ) : (
            <LicensedSearchCard clubSlug={clubSlug} clubName={club.name} returnTo={config.returnTo} onStage={setStage} />
          )}
          {/* Un nom choisi : « J'ai un compte » est déjà dans le formulaire. */}
          {!account && !accountUnreachable && (signingIn || stage.kind === "search" || stage.kind === "request") ? (
            <div className="surface-card flex w-full items-center justify-between gap-3 p-5">
              <span className="type-card text-foreground">{signingIn ? "Pas encore de compte\u00a0?" : "Déjà un compte\u00a0?"}</span>
              <Button
                onClick={() => {
                  setStage(signingIn ? { kind: "search" } : { kind: "account", firstName: "", auth: "sign-in", email: "" });
                  setSigningIn(!signingIn);
                }}
              >
                {signingIn ? "Retrouver mon nom" : "Se connecter"}
              </Button>
            </div>
          ) : null}
        </div>

        {done ? null : (
          <div className={cn("flex flex-col gap-5 self-start [grid-area:steps]", stage.kind !== "search" && "max-lg:hidden")}>
            {/* « Crée ton compte » n'a pas de sens pour quelqu'un de connecté. */}
            {account || accountUnreachable ? null : (
              <>
                <LicensedAccessSteps current={current} />
                <p className="max-w-[44ch] text-sm text-muted">Un compte par personne, chaque parent peut avoir le sien. La connexion reste mémorisée sur cet appareil.</p>
              </>
            )}
            <p className="flex items-center gap-2 text-sm text-muted">
              <ShieldCheck aria-hidden strokeWidth={1.6} className="size-4" />
              {config.audience ?? "Réservé aux licenciés du club et à leurs parents"}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Un titre par étape ; à la recherche, celui de la page demandée (Tables, Planning…). */
function headingOf(stage: LicensedStage, module: { title: string; lead: string }): { title: string; lead: string } {
  if (stage.kind === "request") return REQUEST_TEXT;
  if (stage.kind !== "account") return module;
  if (stage.auth === null) return { title: `Ajoute ${stage.firstName}`, lead: "À ton compte, pour recevoir ses convocations et répondre" };
  const { title, lead } = STEP_TEXT[stage.auth];
  const choosing = stage.auth === "sign-up" || stage.auth === "sign-in";
  return { title, lead: choosing && stage.firstName ? `Pour suivre ${stage.firstName}. Parents : chacun peut avoir son propre compte` : lead(stage.email) };
}
