import { redirect } from "next/navigation";
import { isKnownVisitor } from "@/features/public/known-visitor";

/**
 * `/public/{slug}` seul : un licencié déjà reconnu sur ce navigateur (marqueur
 * posé par `PublicIdentityProvider`, jamais le jeton) arrive sur son accueil ;
 * tous les autres — robots d'indexation compris — sur les résultats publics.
 * Rien n'impose de se connecter (retour du club, 2026-10-01, SEO).
 */
export default async function PublicClubIndex({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  redirect(`/public/${clubSlug}/${(await isKnownVisitor()) ? "accueil" : "resultats"}`);
}
