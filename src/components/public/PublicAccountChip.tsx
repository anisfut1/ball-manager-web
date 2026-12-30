"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, Settings2, ShieldCheck, UserRound } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Popover, menuItemClass } from "@/components/ui/Popover";
import { UserAvatar } from "@/components/shell/UserMenu";
import { usePublicIdentity, type PublicIdentityState } from "@/features/public/PublicIdentityProvider";
import type { PublicViewer } from "@/lib/api/publicViewerState";
import { openClubSpaceAction } from "@/server/actions/auth";
import { isAccountToken } from "@/lib/account/client";

const ADMIN = { label: "Administrateur du club", admin: true };

/** Qualité de la personne reconnue, du droit le plus large au plus simple. */
function roleOf(identity: NonNullable<PublicIdentityState>): { label: string; admin: boolean } {
  const account = isAccountToken(identity.token);
  if (identity.isClubAdmin) return ADMIN;
  if (identity.derogationRequests.canManage) return { label: "Coordinateur des dérogations", admin: true };
  if (identity.derogationRequests.canCreate) return { label: account ? "Coach · connecté·e avec ton compte" : "Coach · reconnu·e via ton ancien lien personnel", admin: false };
  return { label: account ? "Connecté·e avec ton compte" : "Reconnu·e via ton ancien lien personnel", admin: false };
}

/** Même chose pour un compte sans fiche de licencié ici. */
function roleOfAccount(viewer: PublicViewer | null, pending: boolean): { label: string; admin: boolean } {
  if (viewer?.isClubAdmin) return ADMIN;
  if (viewer?.isMember) return { label: "Membre du club", admin: false };
  return { label: pending ? "Compte en attente de validation par le club" : "Compte non rattaché à ce club", admin: false };
}

/**
 * État de connexion, à droite de l'en-tête public. La personne reconnue par le
 * navigateur (fiche de licencié) d'abord ; sinon le compte, lu par le serveur
 * ou par le navigateur ; sinon « Se connecter ». Vide seulement si on ne sait
 * pas (API en panne) et sur la page de connexion.
 */
export function PublicAccountChip({ known }: { known: boolean }) {
  const { identity, account, viewer, forget, signOut, clubSlug } = usePublicIdentity();
  const pathname = usePathname();

  const signedAccount = viewer?.account ?? (account ? { name: null, email: account.email } : null);

  if (!identity && !signedAccount) {
    // Vérification en cours pour quelqu'un de déjà reconnu ici : ni nom ni « Se connecter », qui changerait sous le doigt.
    if (identity === undefined && (known || viewer === null || viewer.isMember)) return <span aria-hidden className="size-8 rounded-full bg-surface-muted" />;
    // API en panne : on n'affirme rien.
    if (viewer === null || pathname.startsWith(`/public/${clubSlug}/connexion`)) return null;
    return (
      <ButtonLink href={`/public/${clubSlug}/connexion`} variant="ink" size="sm" icon={<LogIn />}>
        Se connecter
      </ButtonLink>
    );
  }

  const name = identity ? `${identity.licencie.firstName} ${identity.licencie.lastName}` : (signedAccount?.name ?? signedAccount?.email ?? "Mon compte");
  const email = account?.email ?? viewer?.account?.email ?? null;
  const role = identity ? roleOf(identity) : roleOfAccount(viewer, viewer?.isPending || (account?.people.some((p) => p.status === "pending") ?? false));
  // Un compte (email + mot de passe) n'est pas un lien personnel : le libellé et l'action changent.
  const withAccount = identity ? isAccountToken(identity.token) : true;

  return (
    <Popover
      label={withAccount ? "Mon compte" : "Mon accès"}
      align="end"
      panelClassName="min-w-64"
      trigger={({ toggle, ...aria }) => (
        <button type="button" onClick={toggle} {...aria} aria-label={`Connecté·e en tant que ${name}`} className="-mr-1.5 inline-flex min-h-11 items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 hover:bg-surface-muted aria-expanded:bg-surface-muted">
          <UserAvatar name={name} />
          <span className="hidden max-w-40 truncate text-sm font-medium text-foreground sm:inline">{identity ? identity.licencie.firstName : name}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="px-3 pb-2 pt-1.5">
            <p className="truncate text-sm font-medium text-foreground">{name}</p>
            {email && email !== name ? <p className="type-meta truncate">{email}</p> : null}
            <p className="type-meta flex items-center gap-1.5">
              {role.admin ? <ShieldCheck aria-hidden className="size-3.5 text-subtle" /> : null}
              {role.label}
            </p>
          </div>
          {viewer?.clubAccess && viewer.clubSession ? (
            <Link href={`/c/${clubSlug}/dashboard`} role="menuitem" onClick={close} className={menuItemClass}>
              <Settings2 aria-hidden className="size-4" />
              Espace club
            </Link>
          ) : viewer?.clubAccess ? (
            <form action={openClubSpaceAction.bind(null, clubSlug)}>
              <button type="submit" role="menuitem" className={menuItemClass}>
                <Settings2 aria-hidden className="size-4" />
                Espace club
              </button>
            </form>
          ) : null}
          {identity ? (
            <Link href={`/public/${clubSlug}/compte`} role="menuitem" onClick={close} className={menuItemClass}>
              <UserRound aria-hidden className="size-4" />
              {withAccount ? "Mon compte" : "Créer mon compte"}
            </Link>
          ) : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              void (withAccount ? signOut() : forget());
            }}
            className={menuItemClass}
          >
            <LogOut aria-hidden className="size-4" />
            {withAccount ? "Se déconnecter" : "Oublier ce navigateur"}
          </button>
        </>
      )}
    </Popover>
  );
}
