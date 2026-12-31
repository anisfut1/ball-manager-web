import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/PageHeader";
import { PublicConvocationApp } from "@/features/team-life/ConvocationApp";
import { loadPublicClub } from "@/lib/api/publicPages";

export const metadata: Metadata = { title: "Convocation", robots: { index: false, follow: false } };

/** Préparer la convocation d'un match (coach reconnu) ; l'API seule décide qui y a droit. */
export default async function PublicConvocationPage({ params }: { params: Promise<{ clubSlug: string; id: string }> }) {
  const { clubSlug, id } = await params;
  const club = await loadPublicClub(clubSlug);
  return (
    <PageContainer>
      <PublicConvocationApp clubSlug={clubSlug} matchId={id} timezone={club.timezone} matchHref={`/public/${clubSlug}/matchs/${id}`} />
    </PageContainer>
  );
}
