import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { PLATFORM_NAME } from "@/config/site";
import { StoreBadges } from "@/components/brand/StoreBadges";
import { BrandMark } from "@/components/brand/BrandMark";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { LoginForm } from "@/features/auth/LoginForm";
import { safeRedirectPath } from "@/lib/auth/redirect";

/** Hors de Google : la page d'accueil y prend sa place. */
export const metadata: Metadata = { title: `Connexion · ${PLATFORM_NAME}`, description: `Connexion à ${PLATFORM_NAME} : matchs, équipes, convocations et tables de marque.`, robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  const query = await searchParams;
  const redirectTo = safeRedirectPath(query.redirectTo);
  // Session refusée par l'API (fermée depuis un autre appareil) : elle paraît encore bonne ici, ne pas y renvoyer.
  const closed = query.session === "fermee";

  if (user && !closed) {
    redirect(redirectTo);
  }

  return (
    <main id="main" className="flex min-h-dvh flex-1 flex-col px-4 py-7 sm:px-10">
      <div className="flex items-center gap-2.5">
        <BrandMark />
        <span className="text-[15px] font-semibold text-foreground">{PLATFORM_NAME}</span>
      </div>

      <div className="enter mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
        <header className="text-center">
          <h1 className="type-title text-foreground">Connexion</h1>
          <p className="mx-auto mt-2 max-w-[32ch] text-[17px] leading-snug text-muted">Le même compte pour l&apos;espace club et l&apos;espace licencié</p>
        </header>
        {closed ? (
          <Notice tone="info" className="mt-6">
            Votre session est fermée. Reconnectez-vous pour continuer.
          </Notice>
        ) : null}
        <div className="mt-7 rounded-[var(--radius-xl)] bg-surface-raised p-5 sm:p-7">
          <LoginForm redirectTo={redirectTo === "/" ? undefined : redirectTo} />
        </div>
        <div className="surface-card mt-3 flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="type-card text-foreground">Pas encore de compte ?</h2>
            <p className="mt-0.5 text-sm leading-snug text-muted">Licencié ou parent : créez-le depuis la page de votre club. Dirigeant : demandez à l&apos;administrateur de votre club.</p>
          </div>
          <ButtonLink href="/#clubs">Trouver mon club</ButtonLink>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <p className="text-sm text-muted">L&apos;application Ball Manager</p>
        <StoreBadges />
      </div>
    </main>
  );
}
