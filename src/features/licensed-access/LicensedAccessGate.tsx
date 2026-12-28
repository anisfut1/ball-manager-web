"use client";

import { useId, useState, type ReactNode } from "react";
import { LogIn, Lock, RotateCw, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ClubLogo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { LicensedAccessSteps } from "./LicensedAccessSteps";
import { LicensedSearchCard } from "./LicensedSearchCard";
import { AccountAuthForm } from "@/features/accounts/AccountAuthForm";
import { licensedAccessModules, type LicensedAccessModuleId } from "./modules";

/**
 * Porte d'entrée commune de tous les espaces réservés aux licenciés (Mon
 * espace, Équipe, Planning, Entraînements, Tables de marque, Dérogations,
 * connexion de l'app). Identité : Ball Manager + club + module. Le club
 * vient du shell public (nom, logo, couleur via `--club-accent*`, déjà
 * rendue accessible) : rien n'est propre à un club ici.
 *
 * Mobile : badge, titre, une phrase, puis directement la recherche ; les
 * étapes passent sous la carte. Desktop : hero à gauche, carte à droite.
 */
export function LicensedAccessGate({ module, description, notice }: { module: LicensedAccessModuleId; description?: string; notice?: ReactNode }) {
  const { clubSlug, club, linkExpired, linksEnded, account, accountUnreachable, refresh } = usePublicIdentity();
  const [signingIn, setSigningIn] = useState(false);
  const pendingOnly = account ? account.people.length > 0 && account.people.every((p) => p.status === "pending") : false;
  const config = licensedAccessModules[module];
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="mx-auto grid w-full max-w-[1080px] py-2 sm:py-4 lg:min-h-[calc(100dvh-var(--topbar-height)-180px)] lg:content-center lg:py-12">
      <div className="grid items-start gap-x-20 gap-y-6 [grid-template-areas:'hero'_'card'_'steps'] lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:[grid-template-areas:'hero_card'_'steps_card']">
        <div className="licensed-rise flex flex-col gap-3 [grid-area:hero] lg:gap-4">
          {/* Le nom du club est déjà dans l'en-tête sur mobile. */}
          <span className="hidden min-w-0 items-center gap-2.5 lg:inline-flex">
            <ClubLogo name={club.name} src={club.logoUrl} size="sm" />
            <span className="truncate text-[15px] font-medium text-foreground">{club.name}</span>
          </span>
          <div className="min-w-0">
            <h1 id={titleId} className="type-display text-foreground">
              {config.title}
            </h1>
          </div>
          <p className="max-w-[44ch] text-[15px] text-muted lg:text-lg">{description ?? config.description}</p>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <Lock aria-hidden strokeWidth={1.5} className="size-3.5" />
            {config.audience ?? "Réservé aux licenciés du club et à leurs parents"}
          </p>
        </div>

        <div className="licensed-rise flex flex-col gap-3 [grid-area:card]" style={{ animationDelay: "60ms" }}>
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
          {account && pendingOnly ? (
            <Notice tone="info" title="Demande en cours de validation">
              Ton compte ({account.email}) attend la validation du club. Tu y auras accès dès qu&apos;un administrateur accepte.
            </Notice>
          ) : null}
          {accountUnreachable ? (
            <div role="alert">
              <Notice tone="warning" title="Ton espace ne répond pas pour le moment">
                Tu es toujours connecté·e. Vérifie ta connexion internet, puis réessaie.
              </Notice>
              <Button className="mt-3" variant="secondary" icon={<RotateCw />} onClick={refresh}>
                Réessayer
              </Button>
            </div>
          ) : signingIn && !account ? (
            <div className="relative w-full rounded-[var(--radius-xl)] border border-border bg-surface-raised p-5 shadow-1 sm:p-6">
              <AccountAuthForm clubSlug={clubSlug} initialMode="sign-in" onAuthenticated={refresh} />
            </div>
          ) : (
            <LicensedSearchCard clubSlug={clubSlug} clubName={club.name} returnTo={config.returnTo} />
          )}
          {!account && !accountUnreachable ? (
            <div className="flex w-full items-center justify-between gap-3 px-1 py-1">
              <span className="text-sm text-muted">{signingIn ? "Pas encore de compte" : "Tu as déjà un compte"}</span>
              <Button size="sm" variant="secondary" icon={signingIn ? <Search /> : <LogIn />} onClick={() => setSigningIn((v) => !v)}>
                {signingIn ? "Retrouver mon nom" : "Se connecter"}
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-4 [grid-area:steps]">
          {/* « Crée ton compte » n'a pas de sens pour quelqu'un de connecté. */}
          {account || accountUnreachable ? null : (
            <>
              <LicensedAccessSteps />
              <p className="max-w-[44ch] text-[13px] text-muted">Un compte par personne, chaque parent peut avoir le sien. La connexion reste mémorisée sur cet appareil.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
