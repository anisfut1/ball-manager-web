import type { Metadata } from "next";
import { getPublicClub } from "@/lib/api/publicTables";
import { PageContainer } from "@/components/ui/PageHeader";
import { PublicCoachTasksApp } from "@/features/coach-tasks/PublicCoachTasksApp";

export const metadata: Metadata = { title: "Tâches des coachs" };

/**
 * Tâches coachs dans l'espace licencié (demande du club, 2026-11-30 : « c'est
 * l'admin club qui doit pouvoir le faire, dans /public ») : réservé aux
 * licenciés cochés « Admin » dans Joueurs. Le serveur revérifie le rôle.
 */
export default async function PublicCoachTasksPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await getPublicClub(clubSlug);
  return (
    <PageContainer width="default">
      <PublicCoachTasksApp clubSlug={clubSlug} clubName={club.name} timeZone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
