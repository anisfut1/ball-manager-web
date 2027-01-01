import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";
import { TeamsManager } from "@/features/admin/TeamsManager";

/**
 * Gestion des équipes (demande du club, voir docs/TEAMS.md côté
 * ball-manager-back) : créer/renommer/reclasser/activer une équipe AVANT
 * même tout engagement FFBB confirmé (catégories encore en phase de
 * brassage en 2026-2027).
 */
export default async function ClubTeamsAdminPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  // Sans la liste des équipes vides, la page reste utilisable : seul « Supprimer » manque.
  const [teams, deletableIds] = await Promise.all([api.clubs.teams(club.id), api.clubs.deletableTeamIds(club.id).catch(() => [])]);

  return (
    <PageContainer width="default">
      <AdminSection clubSlug={clubSlug} section="reglages" active="teams" counts={settingsTabCounts(club.id)} description="Les équipes arrivent seules de la FFBB. Renommez-les librement : elle les reconnaît par leur catégorie, leur sexe et leur numéro." />
      <TeamsManager clubId={club.id} teams={teams} deletableIds={deletableIds} />
    </PageContainer>
  );
}
