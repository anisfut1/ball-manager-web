import { requireClubAdminContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { PublicAccessList } from "@/features/tables/PublicAccessList";
import { PublicLinkBanner } from "@/features/tables/PublicLinkBanner";
import { ClaimRequestsPanel } from "@/features/tables/ClaimRequestsPanel";

/**
 * Accès à l'espace public : qui a un compte, qui reste à inviter, et les demandes à valider. `club_admin` uniquement
 * (voir ball-manager-back/docs/PUBLIC_TABLE_ACCESS.md).
 */
export default async function PublicAccessPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubAdminContext(clubSlug);
  const [access, claimRequests] = await Promise.all([api.tables.listPublicAccess(club.id), api.tables.claimRequests(club.id)]);

  return (
    <PageContainer width="default">
      <PageHeader
        back={{ href: `/c/${clubSlug}/tables`, label: "Tables de marque" }}
        eyebrow="Tables de marque"
        title="Accès publics"
        description="Chaque licencié ou parent entre avec son compte : email et mot de passe."
      />
      <PublicLinkBanner clubSlug={clubSlug} />
      <ClaimRequestsPanel clubId={club.id} requests={claimRequests} />
      <PublicAccessList clubId={club.id} clubSlug={clubSlug} entries={access.entries} linksEndOn={access.linksEndOn} />
    </PageContainer>
  );
}
