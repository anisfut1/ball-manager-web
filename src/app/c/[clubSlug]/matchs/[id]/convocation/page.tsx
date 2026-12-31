import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/PageHeader";
import { ClubConvocationApp } from "@/features/team-life/ConvocationApp";
import { TEAM_LIFE_MANAGER_ROLES } from "@/features/team-life/roles";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";

export const metadata: Metadata = { title: "Convocation" };

/** Préparer la convocation d'un match : coach de l'équipe ou admin (l'API revérifie l'équipe). */
export default async function ClubConvocationPage({ params }: { params: Promise<{ clubSlug: string; id: string }> }) {
  const { clubSlug, id } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, TEAM_LIFE_MANAGER_ROLES);
  return (
    <PageContainer>
      <ClubConvocationApp clubId={club.id} matchId={id} timezone={club.timezone} matchHref={`/c/${clubSlug}/matchs/${id}`} />
    </PageContainer>
  );
}
