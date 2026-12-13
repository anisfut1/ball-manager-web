import type { Metadata } from "next";
import { getPublicClub } from "@/lib/api/publicTables";
import { BackButton, PageContainer } from "@/components/ui/PageHeader";
import { PublicPollApp } from "@/features/polls/PublicPollApp";

/** Page de personnes : ni indexée ni suivie. */
export const metadata: Metadata = { title: "Sondage", robots: { index: false, follow: false } };

/**
 * Répondre à un sondage du club ou d'une équipe : destination des notifications
 * (`/public/{slug}/sondages/{id}`, web et app). Même accès que le reste de l'espace licencié.
 */
export default async function PublicPollPage({ params }: { params: Promise<{ clubSlug: string; pollId: string }> }) {
  const { clubSlug, pollId } = await params;
  const club = await getPublicClub(clubSlug);
  return (
    <PageContainer width="narrow" className="gap-6">
      <BackButton href={`/public/${clubSlug}/accueil`} label="Accueil" />
      <PublicPollApp clubSlug={clubSlug} pollId={pollId} timezone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
