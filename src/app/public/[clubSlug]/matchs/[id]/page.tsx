import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPublicClub, loadPublicMatch } from "@/lib/api/publicPages";
import { matchShare } from "@/features/share/share-text";
import { shareMetadata } from "@/features/share/share-metadata";
import { listPublicMatchDocuments } from "@/lib/api/publicMatches";
import { getPublicVisit } from "@/lib/api/publicViewer";
import { ApiError } from "@/lib/api/client";
import { PageContainer, BackButton } from "@/components/ui/PageHeader";
import { MatchDetailView } from "@/features/matches/detail/MatchDetailView";
import { PageViewer } from "@/features/public/PageViewer";
import { EmarqueSection } from "@/features/matches/detail/EmarqueSection";
import { parseMatchSection, parseMatchTab } from "@/features/matches/detail/labels";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { PublicMatchRequestBlock } from "@/features/public-derogations/PublicMatchRequestBlock";
import { PublicOfficialDerogationBlock } from "@/features/public-derogations/PublicOfficialDerogationBlock";
import { PublicMatchFamilyBlock, PublicMatchTeamLifeBlock } from "@/features/team-life/MatchTeamLifeBlocks";

/** Page de personnes : ni indexée ni suivie (pas de Disallow dans robots.txt, sinon les robots ne liraient pas ce noindex). */
const NOT_INDEXED: Metadata = { robots: { index: false, follow: false } };

/** L'affiche ou le score, pour l'onglet et l'aperçu d'un lien partagé. Aucun nom de personne (share-text.ts). */
export async function generateMetadata({ params }: { params: Promise<{ clubSlug: string; id: string }> }): Promise<Metadata> {
  const { clubSlug, id } = await params;
  try {
    const [club, match] = await Promise.all([loadPublicClub(clubSlug), loadPublicMatch(clubSlug, id)]);
    const share = matchShare(match, club);
    const { title, description } = share;
    const url = `/public/${club.slug}/matchs/${match.id}`;
    // `v` change avec tout ce que l'image montre (score, date, gymnase) : les robots reviennent alors la chercher.
    const version = createHash("sha256").update(JSON.stringify([share.context, share.center, share.day, share.venue])).digest("hex").slice(0, 8);
    return { ...NOT_INDEXED, title: { absolute: title }, ...shareMetadata({ title, description, url, image: `${url}/partage?v=${version}` }) };
  } catch {
    // Match introuvable ou API en panne : la page elle-même le dit.
    return NOT_INDEXED;
  }
}

/**
 * Fiche match PUBLIQUE (retour du club, 2026-09-29 : "toutes les infos en
 * vue directe... sans les fonctions admin, et sans compte"). Mêmes vues
 * que la vue authentifiée (MatchDetailView en `mode="public"`) : aucun
 * bouton d'action pour un simple visiteur — voir ball-manager-back/docs/PUBLIC_MATCHES.md.
 * Seule exception : un coach reconnu par son lien personnel peut demander une
 * dérogation (`PublicMatchRequestBlock`, retour du club 2026-10-01).
 */
export default async function PublicMatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ clubSlug: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { clubSlug, id } = await params;
  const query = await searchParams;
  const tab = parseMatchTab(query.tab);

  const { viewer } = await getPublicVisit(clubSlug);
  let club;
  let match: MatchDetailsDto;
  try {
    // Aucune dérogation en vue publique (retour du club, 2026-10-01) : jamais chargée ici.
    [club, match] = await Promise.all([loadPublicClub(clubSlug), loadPublicMatch(clubSlug, id)]);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  return (
    <PageContainer width="wide" className="gap-6">
      <BackButton href={`/public/${clubSlug}/matchs`} label="Retour aux matchs" />
      <PageViewer viewer={viewer} showNote={tab === "composition" || tab === "statistiques"} />
      <MatchDetailView
        match={match}
        derogation={null}
        tab={tab}
        section={parseMatchSection(query.tab)}
        basePath={`/public/${clubSlug}/matchs`}
        club={{ name: club.name, logoUrl: club.logoUrl }}
        derogationClubId={club.slug}
        mode="public"
        isAdmin={false}
        playerBasePath={`/public/${clubSlug}/joueurs`}
        // Famille : disponibilité, convocation, maillots de CE match (destination des liens de convocation, web et app iOS).
        personal={<PublicMatchFamilyBlock clubSlug={clubSlug} matchId={id} timezone={club.timezone} />}
        // Rien pour un simple visiteur : coach de l'équipe ou admin reconnu (vie d'équipe, demande de dérogation, puis
        // dérogation officielle FBI pour l'admin et le coordinateur).
        staff={
          <>
            <PublicMatchTeamLifeBlock clubSlug={clubSlug} matchId={id} timezone={club.timezone} matchHref={`/public/${clubSlug}/matchs/${id}`} />
            <PublicMatchRequestBlock clubSlug={clubSlug} matchId={id} />
            <PublicOfficialDerogationBlock clubSlug={clubSlug} matchId={id} />
          </>
        }
        emarque={<EmarqueSection match={match} mode="public" isAdmin={false} clubId={club.slug} load={async () => ({ documents: await listPublicMatchDocuments(clubSlug, id), previousSheets: [] })} />}
      />
    </PageContainer>
  );
}
