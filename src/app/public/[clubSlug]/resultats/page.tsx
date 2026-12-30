import type { Metadata } from "next";
import { loadCupGroups, loadPublicClub, loadResultGroups } from "@/lib/api/publicPages";
import { metadataWithoutData, searchRobots, shareMetadata } from "@/features/share/share-metadata";
import { groupTeamName, recordText } from "@/features/share/share-text";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { PublicMatchTabs } from "@/components/public/PublicMatchTabs";
import { ResultsView } from "@/features/results/ResultsView";

interface PageInput {
  params: Promise<{ clubSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Un titre par équipe (`?equipe=`) : c'est ce que les gens cherchent. Équipe inconnue : la page générale. */
export async function generateMetadata({ params, searchParams }: PageInput): Promise<Metadata> {
  const { clubSlug } = await params;
  const equipe = (await searchParams).equipe;
  let club, groups;
  try {
    [club, groups] = await Promise.all([loadPublicClub(clubSlug), loadResultGroups(clubSlug)]);
  } catch (error) {
    return metadataWithoutData(error, clubSlug);
  }
  const group = groups.find((g) => g.key === equipe);
  const base = `/public/${club.slug}`;
  const query = group ? `?equipe=${group.key}` : "";
  const title = group ? `Résultats ${groupTeamName(group, club.name)}` : "Résultats et classements";
  const description = group
    ? `${[recordText(group.record), `Scores, classement et derniers matchs de l'équipe ${groupTeamName(group, club.name)} de ${club.name}`].filter(Boolean).join(". ")}.`
    : `Tous les scores de la saison et les classements de ${club.name}, équipe par équipe, mis à jour après chaque match.`;
  return {
    title,
    ...shareMetadata({ title: `${title} · ${club.name}`, description, url: `${base}/resultats${query}`, image: `${base}/partage${query}` }),
    alternates: { canonical: `${base}/resultats${query}` },
    robots: searchRobots(clubSlug),
  };
}

/**
 * Onglet « Résultats » de l'espace public (retour du club, 2026-10-01 :
 * "mettre du coup les résultats qu'on a déjà, par catégorie, et même le
 * classement... dispo sur FFBB"). Lecture seule, aucune identité requise ;
 * le club est déjà validé par le layout.
 */
export default async function PublicResultsPage({ params, searchParams }: PageInput) {
  const { clubSlug } = await params;
  const equipe = (await searchParams).equipe;
  const [club, groups, cups] = await Promise.all([loadPublicClub(clubSlug), loadResultGroups(clubSlug), loadCupGroups(clubSlug)]);

  return (
    <PageContainer width="wide">
      <PageHeader title="Résultats" description="Scores de la saison, coupes et classements FFBB" />
      <PublicMatchTabs clubSlug={clubSlug} active="resultats" />
      <ResultsView
        groups={groups}
        cups={cups}
        selectedKey={typeof equipe === "string" ? equipe : null}
        basePath={`/public/${clubSlug}/resultats`}
        matchBasePath={`/public/${clubSlug}/matchs`}
        club={{ name: club.name, logoUrl: club.logoUrl }}
      />
    </PageContainer>
  );
}
