import type { Metadata } from "next";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { ListHeader } from "@/components/ui/ListHeader";
import { PageContainer } from "@/components/ui/PageHeader";
import { RetryButton } from "@/components/ui/RetryButton";
import { ErrorState } from "@/components/ui/States";
import { AdminCoachTasks } from "@/features/coach-tasks/AdminCoachTasks";
import { weekFromParam } from "@/features/coach-tasks/week";

export const metadata: Metadata = { title: "Tâches des coachs" };

/**
 * Tâches des coachs (demande du club, 2026-11-30) : les admins donnent des tâches à un coach ou à tous, une fois ou
 * régulièrement ; chaque coach les coche dans « Ma checklist » (accueil de l'espace licencié).
 */
export default async function CoachTasksAdminPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ semaine?: string | string[] }> }) {
  const [{ clubSlug }, { semaine }] = await Promise.all([params, searchParams]);
  const club = await requireClubAdminContext(clubSlug);
  const initial = await part(api.coachTasks.list(club.id, weekFromParam(semaine) ?? undefined));

  return (
    <PageContainer width="wide" className="gap-6">
      <ListHeader title="Tâches des coachs" description="La liste de la semaine, pour chacun" />
      {initial ? <AdminCoachTasks clubId={club.id} clubSlug={clubSlug} initial={initial} timeZone={club.timezone || "Europe/Paris"} /> : <ErrorState title="Tâches indisponibles" description="Réessayez dans un instant." action={<RetryButton />} />}
    </PageContainer>
  );
}
