import { Users } from "lucide-react";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { part } from "@/lib/api/part";
import { hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { PageContainer } from "@/components/ui/PageHeader";
import { ListHeader } from "@/components/ui/ListHeader";
import { sectionTabs } from "@/components/shell/club-sections";
import { EmptyState } from "@/components/ui/States";
import { AccessRow } from "@/features/access/AccessRow";
import { AddPersonButton } from "@/features/licencies/AddPersonButton";
import { LicenceImportPanel } from "@/features/licencies/LicenceImportPanel";
import { RosterBoard } from "@/features/licencies/RosterBoard";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Joueurs du club, équipe par équipe (docs/TEAMS.md côté ball-manager-back), toutes les équipes, même vides. Administrateur :
 * ce qui attend (accès, licences FBI), un filtre, « Ajouter une personne », et changer quelqu'un d'équipe sur sa ligne ou
 * en le glissant. Le reste se fait dans la fiche de chacun.
 */
export default async function JoueursPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireClubContext(clubSlug);
  const isAdmin = isClubAdmin(club.roles);
  // Demandes d'accès : club_admin et correspondant_club (le back filtre les fiches staff pour le second).
  const canReview = hasAnyRole(club.roles, ["club_admin", "correspondant_club"]);
  const [licencies, teams, importStatus, claims, queue] = await Promise.all([
    api.licencies.list(club.id),
    api.clubs.teams(club.id),
    isAdmin ? part(api.licencies.importStatus(club.id)) : null,
    isAdmin ? part(api.tables.claimRequests(club.id)) : [],
    canReview ? part(api.accountLinks.queue(club.id)) : null,
  ]);

  return (
    <PageContainer width="wide" className="gap-6">
      <ListHeader title="Équipes" tabs={sectionTabs(clubSlug, "equipes", "joueurs", club.roles)} description={licencies.length ? `${plural(licencies.length, "personne")} dans ${plural(teams.length, "équipe")}` : "Les licenciés du club, équipe par équipe"} />
      {canReview ? (
        <div className={isAdmin ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}>
          <AccessRow href={`/c/${clubSlug}/joueurs/acces`} queue={queue} claims={claims} />
          {isAdmin ? <LicenceImportPanel clubId={club.id} clubSlug={clubSlug} initialStatus={importStatus} /> : null}
        </div>
      ) : null}
      {licencies.length === 0 ? (
        <>
          <EmptyState icon={<Users />} title="Aucun licencié pour l'instant" description="Ils arrivent avec les licences FBI ou les feuilles e-Marque. Un administrateur peut aussi ajouter quelqu'un." />
          {isAdmin ? <AddPersonButton clubId={club.id} teams={teams} /> : null}
        </>
      ) : (
        <RosterBoard clubId={club.id} clubSlug={clubSlug} licencies={licencies} teams={teams} isAdmin={isAdmin} notInFbiIds={importStatus?.lastRun?.notInExportIds ?? undefined} add={isAdmin ? <AddPersonButton clubId={club.id} teams={teams} /> : null} />
      )}
    </PageContainer>
  );
}
