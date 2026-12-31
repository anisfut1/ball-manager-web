import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { PLATFORM_NAME } from "@/config/site";
import { Landing } from "@/features/landing/Landing";
import { landingClubs, loadActiveClubs } from "@/features/landing/load-clubs";
import { knownHomeClub } from "@/features/public/known-visitor";
import { shareMetadata } from "@/features/share/share-metadata";
import { getCurrentUser } from "@/lib/auth/session";
import { ConnectedHome, licenseeHome } from "./connected-home";

const TITLE = `${PLATFORM_NAME} : votre club de basket`;
export const metadata: Metadata = {
  title: TITLE,
  alternates: { canonical: "/" },
  ...shareMetadata({ title: TITLE, description: "Trouvez votre club de basket : matchs, résultats, convocations et entraînements, sur le site et dans l'application.", url: "/", image: "/partage-ball-manager.png" }),
};

/**
 * Racine du site. Personne de connecté : page d'accueil publique, ou l'accueil de son club pour un licencié déjà reconnu
 * sur ce navigateur. Connecté : son espace, avec l'écran de chargement pour lui seul. Pas de `loading.tsx` à la racine :
 * il cacherait la page d'accueil le temps que le JavaScript arrive.
 */
export default async function HomePage() {
  if (await getCurrentUser()) {
    return (
      <Suspense fallback={<PageSkeleton cards={2} />}>
        <ConnectedHome />
      </Suspense>
    );
  }
  const [clubs, home] = await Promise.all([loadActiveClubs(), knownHomeClub()]);
  // Seulement un club encore actif : sinon « Page introuvable », dont le bouton ramène ici, sans fin.
  if (home && clubs.some((club) => club.slug === home)) redirect(licenseeHome(home));
  return <Landing clubs={landingClubs(clubs)} />;
}
