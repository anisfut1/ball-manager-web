import type { Metadata } from "next";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";
import { TeamsManager } from "@/features/admin/TeamsManager";

export const metadata: Metadata = { title: "Réglages des équipes" };

/**
 * Gestion des équipes (demande du club, voir docs/TEAMS.md côté
 * ball-manager-back) : créer/renommer/reclasser/activer une équipe AVANT
 * même tout engagement FFBB confirmé (catégories encore en phase de
 * brassage en 2026-2027).
 */
export default async function ClubTeamsAdminPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ equipe?: string | string[] }> }) {
  const [{ clubSlug }, { equipe }] = await Promise.all([params, searchParams]);
  const club = await requireClubAdminContext(clubSlug);
  // Sans la liste des équipes vides, la page reste utilisable : seul « Supprimer » manque.
  const [teams, deletableIds] = await Promise.all([api.clubs.teams(club.id), part(api.clubs.deletableTeamIds(club.id))]);

  return (
    <PageContainer className="gap-6">
      <AdminSection clubSlug={clubSlug} section="reglages" active="teams" counts={settingsTabCounts(club.id)} description="Les équipes arrivent seules de la FFBB. Renommez-les librement." />
      <TeamsManager clubId={club.id} teams={teams} deletableIds={deletableIds ?? []} open={typeof equipe === "string" ? equipe : null} />
    </PageContainer>
  );
}
