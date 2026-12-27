import type { Metadata } from "next";
import { getTableLeaderboard } from "@/lib/api/publicTables";
import { getPublicViewerProof } from "@/lib/api/publicViewer";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { TableLeaderboard } from "@/features/tables/TableLeaderboard";

/** Page de personnes : ni indexée ni suivie (pas de Disallow dans robots.txt, sinon les robots ne liraient pas ce noindex). */
export const metadata: Metadata = { title: "Classement des tables", robots: { index: false, follow: false } };

/**
 * Classement des tables de marque, visible de tous sans identification (retour du club, 2026-10-08).
 * Lien vers une fiche seulement si une preuve de visiteur a été envoyée : pour un anonyme,
 * l'identifiant d'un mineur est aléatoire et mène à une 404. Limite : une preuve refusée par
 * le back (expirée, révoquée) garde les liens d'une réponse réduite.
 */
export default async function PublicTableLeaderboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const viewer = await getPublicViewerProof(clubSlug);
  const leaderboard = await getTableLeaderboard(clubSlug, viewer);

  return (
    <PageContainer width="default">
      <PageHeader back={{ href: `/public/${clubSlug}/tables`, label: "Tables de marque" }} title="Classement" description="Tables tenues cette saison, matchs passés" />
      <TableLeaderboard leaderboard={leaderboard} playerBasePath={viewer.present ? `/public/${clubSlug}/joueurs` : undefined} />
    </PageContainer>
  );
}
