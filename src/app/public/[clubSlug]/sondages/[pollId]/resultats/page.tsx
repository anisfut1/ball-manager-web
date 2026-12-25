import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/PageHeader";
import { TeamPollResultsApp } from "@/features/team-polls/TeamPollResultsApp";
import { getPublicClub } from "@/lib/api/publicTables";

/** Page de personnes : ni indexée ni suivie. */
export const metadata: Metadata = { title: "Réponses au sondage", robots: { index: false, follow: false } };

export default async function TeamPollResultsPage({ params, searchParams }: { params: Promise<{ clubSlug: string; pollId: string }>; searchParams: Promise<{ envoye?: string }> }) {
  const [{ clubSlug, pollId }, query] = await Promise.all([params, searchParams]);
  const club = await getPublicClub(clubSlug);
  return (
    <PageContainer>
      <TeamPollResultsApp clubSlug={clubSlug} pollId={pollId} timezone={club.timezone || "Europe/Paris"} justSent={query.envoye === "1"} />
    </PageContainer>
  );
}
