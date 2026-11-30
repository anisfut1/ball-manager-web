import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { CoachTasksManager } from "@/features/coach-tasks/CoachTasksManager";

/**
 * Tâches coachs (demande du club, 2026-11-30) : les admins affectent des
 * tâches à un coach ou à tous les coachs, ponctuelles ou récurrentes ; chaque
 * coach les coche dans « Ma checklist de la semaine » (accueil de l'espace licencié).
 */
export default async function CoachTasksAdminPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const initial = await api.coachTasks.list(club.id);

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Administration"
        title="Tâches coachs"
        description="La checklist de la semaine de chaque coach. Une tâche pour un coach ou pour tous les coachs, une seule fois ou récurrente. Les coachs la cochent depuis leur accueil."
      />
      <CoachTasksManager clubId={club.id} clubSlug={clubSlug} initial={initial} timeZone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
