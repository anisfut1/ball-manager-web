import type { Metadata } from "next";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { ListHeader } from "@/components/ui/ListHeader";
import { PageContainer } from "@/components/ui/PageHeader";
import { ClubPolls } from "@/features/polls/ClubPolls";
import { PollDeletedToast } from "@/features/polls/PollDeletedToast";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

export const metadata: Metadata = { title: "Sondages" };

/** Sondages du club et des équipes (créés par les coachs), dans une seule liste ; `?scope=club` ou `?scope=team` la réduit. */
export default async function PollsPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, POLL_MANAGER_ROLES);
  const [ofClub, ofTeams] = await Promise.all([part(api.polls.list(club.id, "club")), part(api.polls.list(club.id, "team"))]);

  return (
    <PageContainer width="wide" className="gap-6">
      <ListHeader title="Sondages" description="Posez une question, suivez les réponses" />
      <PollDeletedToast />
      <ClubPolls polls={[...(ofClub ?? []), ...(ofTeams ?? [])]} incomplete={ofClub === null || ofTeams === null} clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
