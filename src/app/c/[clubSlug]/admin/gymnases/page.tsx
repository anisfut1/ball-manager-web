import type { Metadata } from "next";
import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminSection } from "@/features/admin/AdminSection";
import { settingsTabCounts } from "@/features/admin/suivi-tab-counts";
import { VenuesBoard } from "@/features/admin/VenuesBoard";

export const metadata: Metadata = { title: "Gymnases" };

/**
 * Gymnases du club : leurs fermetures (journée ou demi-journée, avec ce qu'il faut déplacer ; demande du club, 2026-10-22)
 * et ceux proposés dans le planning des demandes de dérogation.
 */
export default async function ClubVenuesAdminPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [venues, closures] = await Promise.all([part(api.members.venues(club.id)), part(api.members.venueClosures(club.id))]);

  return (
    <PageContainer className="gap-6">
      <AdminSection clubSlug={clubSlug} section="reglages" active="gymnases" counts={settingsTabCounts(club.id)} description="Ils arrivent de la FFBB avec vos matchs" />
      <VenuesBoard clubId={club.id} clubSlug={clubSlug} timeZone={club.timezone || "Europe/Paris"} venues={venues} closures={closures} />
    </PageContainer>
  );
}
