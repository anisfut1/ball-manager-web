import type { Metadata } from "next";
import { getPublicClub } from "@/lib/api/publicTables";
import { PageContainer } from "@/components/ui/PageHeader";
import { PublicTablesApp } from "@/features/public-tables/PublicTablesApp";

export const metadata: Metadata = { title: "Tables de marque" };

/**
 * Onglet Tables de l'espace public sans compte (retour du club,
 * 2026-09-29) — le club est déjà validé par le layout (404 sinon). Toute
 * la logique (identification, tableau) vit côté client.
 */
export default async function PublicTablesPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ match?: string | string[] }> }) {
  const [{ clubSlug }, { match }] = await Promise.all([params, searchParams]);
  const club = await getPublicClub(clubSlug);

  return (
    <PageContainer width="wide">
      <PublicTablesApp clubSlug={clubSlug} clubTimezone={club.timezone} focusMatchId={typeof match === "string" ? match : null} />
    </PageContainer>
  );
}
