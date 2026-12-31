import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, UsersRound } from "lucide-react";
import { isPlatformAdmin } from "@/lib/auth/platform";
import { listUserClubs } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { licenseeClubsOf } from "@/lib/api/me";
import { PLATFORM_NAME } from "@/config/site";
import { BrandMark } from "@/components/brand/BrandMark";
import { ClubLogo } from "@/components/ui/Logo";
import { EmptyState } from "@/components/ui/States";
import { ClubFinder } from "@/features/landing/ClubFinder";
import { loadLandingClubs } from "@/features/landing/load-clubs";
import { SignOutForm } from "@/features/session/SignOutForm";
import { clubAccentStyle } from "@/lib/ui/accent";

export const licenseeHome = (slug: string) => `/public/${slug}/accueil`;

/**
 * Racine du site pour une personne connectée : résout le contexte club de l'utilisateur
 * (§14 du brief SaaS) plutôt que de rediriger vers une destination unique.
 * - platform_admin : espace Clubs (/platform/clubs)
 * - 0 club, mais une fiche suivie : espace licencié (choix si plusieurs clubs)
 * - rien du tout : message d'accueil
 * - 1 club : redirection directe
 * - plusieurs clubs : choix
 */
export async function ConnectedHome() {
  const [clubs, canManagePlatform] = await Promise.all([listUserClubs(), isPlatformAdmin()]);

  // L'opérateur de la plateforme arrive sur l'espace Clubs, jamais
  // directement dans un club (retour du club, 2026-10-08).
  if (canManagePlatform) redirect("/platform/clubs");

  if (clubs.length === 1) {
    redirect(`/c/${clubs[0]!.slug}/dashboard`);
  }

  // Compte de licencié ou de parent : son accueil, qui dit aussi « en attente » si le club ne l'a pas encore validé.
  const licenseeClubs = clubs.length === 0 ? licenseeClubsOf(await api.me()) : [];
  if (licenseeClubs.length === 1) redirect(licenseeHome(licenseeClubs[0]!.slug));

  const clubSpaces = clubs.map((club) => ({ ...club, href: `/c/${club.slug}/dashboard`, detail: `/c/${club.slug}` }));
  const licenseeSpaces = licenseeClubs.map((club) => ({ ...club, accentColor: null, href: licenseeHome(club.slug), detail: club.status === "pending" ? "En attente de validation du club" : "Espace licencié" }));
  const choices = [...clubSpaces, ...licenseeSpaces];

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <span className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-sm font-medium">{PLATFORM_NAME}</span>
        </span>
        <SignOutForm clubSlugs={choices.map((club) => club.slug)}>
          <button type="submit" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground">
            Se déconnecter
          </button>
        </SignOutForm>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-4 py-10">
        {choices.length === 0 ? (
          <>
            <EmptyState
              icon={<UsersRound />}
              title="Aucun club pour l'instant"
              description="Votre compte n'est membre d'aucun club. Licencié ou parent : retrouvez votre fiche depuis la page publique de votre club. Dirigeant : demandez à l'administrateur de vous inviter."
            />
            <ClubFinder clubs={await loadLandingClubs()} />
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2 text-center">
              <p className="type-eyebrow">Vos espaces</p>
              <h1 className="type-title text-foreground">Choisir un club</h1>
            </div>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {choices.map((club) => (
                <li key={club.slug} style={clubAccentStyle(club.accentColor)} className="accent-scope">
                  <Link href={club.href} data-interactive="true" className="surface-card group flex items-center gap-4 p-4">
                    <ClubLogo name={club.name} src={club.logoUrl} size="lg" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium text-foreground">{club.name}</span>
                      <span className="type-meta truncate">{club.detail}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-hover:text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
