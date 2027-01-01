import type { Metadata } from "next";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { isClubAdmin } from "@/lib/permissions/roles";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { AccessBoard } from "@/features/access/AccessBoard";

export const metadata: Metadata = { title: "Accès" };

/**
 * Accès au club : qui a un compte, qui reste à inviter, et les demandes à trancher (ball-manager-back,
 * docs/PUBLIC_TABLE_ACCESS.md). `club_admin` voit tout ; `correspondant_club` seulement les rattachements, comme l'API.
 */
export default async function AccessPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, ["club_admin", "correspondant_club"]);
  const admin = isClubAdmin(club.roles);
  const [queue, claims, access, links] = await Promise.all([
    part(api.accountLinks.queue(club.id)),
    admin ? part(api.tables.claimRequests(club.id)) : null,
    admin ? part(api.tables.listPublicAccess(club.id)) : null,
    admin ? part(api.accountLinks.list(club.id, "active")) : null,
  ]);
  const connected = access?.entries.filter((e) => e.accounts.length > 0).length ?? 0;

  return (
    <PageContainer width="wide" className="gap-6">
      <PageHeader
        back={{ href: `/c/${clubSlug}/joueurs`, label: "Joueurs" }}
        title="Qui a son espace ?"
        description={access?.entries.length ? `${connected} personne${connected > 1 ? "s" : ""} sur ${access.entries.length}` : "Les comptes qui suivent quelqu'un du club"}
      />
      <AccessBoard clubId={club.id} clubSlug={clubSlug} queue={queue} admin={admin ? { claims, access, links } : undefined} />
    </PageContainer>
  );
}
