import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { PLATFORM_NAME } from "@/config/site";
import { StoreBadges } from "@/components/brand/StoreBadges";
import { BrandMark } from "@/components/brand/BrandMark";
import { SheetPreview } from "@/components/brand/SheetPreview";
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
    <main id="main" className="grid min-h-dvh flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-sm font-medium text-foreground">{PLATFORM_NAME}</span>
        </div>

        <div className="enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="type-display text-foreground">Connexion</h1>
          <p className="mt-2 text-[15px] text-muted">Le même compte pour l&apos;espace club et l&apos;espace licencié</p>
          {closed ? (
            <Notice tone="info" className="mt-6">
              Votre session est fermée. Reconnectez-vous pour continuer.
            </Notice>
          ) : null}
          <div className="mt-8">
            <LoginForm redirectTo={redirectTo === "/" ? undefined : redirectTo} />
          </div>
        </div>

        <div className="mb-6 flex flex-col gap-3">
          <p className="text-[13px] font-medium text-foreground">L&apos;application Ball Manager</p>
          <StoreBadges />
        </div>
        <p className="text-[13px] text-muted">Pas encore de compte ? Licencié ou parent : créez-le depuis la{" "}
          <Link href="/#clubs" className="text-foreground underline underline-offset-4">
            page de votre club
          </Link>
          . Dirigeant : demandez à l&apos;administrateur de votre club</p>
      </section>

      <aside aria-hidden className="relative hidden flex-col justify-center gap-8 border-l border-border bg-surface-muted px-16 lg:flex">
        <SheetPreview />
        <p className="max-w-lg text-[15px] text-muted">Calendrier FFBB, feuilles e-Marque et tables de marque, pour tout le club</p>
      </aside>
    </main>
  );
}
