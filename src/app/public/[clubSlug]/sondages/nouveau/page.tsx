import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/PageHeader";
import { NewTeamPollApp } from "@/features/team-polls/TeamPollForm";
import { getPublicClub } from "@/lib/api/publicTables";

export const metadata: Metadata = { title: "Nouveau sondage", robots: { index: false, follow: false } };

/** Créer et envoyer un sondage d'équipe ; `?equipe=` coche l'équipe d'où l'on vient. */
export default async function NewTeamPollPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<{ equipe?: string | string[] }> }) {
  const [{ clubSlug }, query] = await Promise.all([params, searchParams]);
  const club = await getPublicClub(clubSlug);
  return (
    <PageContainer>
      <NewTeamPollApp clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} initialTeamId={typeof query.equipe === "string" ? query.equipe : null} />
    </PageContainer>
  );
}
