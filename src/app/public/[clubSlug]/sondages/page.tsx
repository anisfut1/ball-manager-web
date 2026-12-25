import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/PageHeader";
import { TeamPollsApp } from "@/features/team-polls/TeamPollsApp";
import { getPublicClub } from "@/lib/api/publicTables";

export const metadata: Metadata = { title: "Sondages", robots: { index: false, follow: false } };

/** Sondages d'équipe du coach (plan 22). Répondre à un sondage reste `/sondages/{id}`. */
export default async function PublicTeamPollsPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ supprime?: string }> }) {
  const [{ clubSlug }, query] = await Promise.all([params, searchParams]);
  const club = await getPublicClub(clubSlug);
  return (
    <PageContainer>
      <TeamPollsApp clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} deleted={query.supprime === "1"} />
    </PageContainer>
  );
}
