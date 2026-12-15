import { redirect } from "next/navigation";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { AdminPollForm } from "@/features/polls/AdminPollForm";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

/** Modification d'un brouillon : un sondage déjà envoyé ne se modifie plus (409 POLL_ALREADY_SENT), retour au détail. */
export default async function EditPollPage({ params }: { params: Promise<{ clubSlug: string; pollId: string }> }) {
  const { clubSlug, pollId } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, POLL_MANAGER_ROLES);
  const poll = await api.polls.get(club.id, pollId);
  if (poll.status !== "draft") redirect(`/c/${clubSlug}/sondages/${pollId}`);
  const [{ categories, groups }, teams] = await Promise.all([api.polls.categories(club.id), api.polls.teams(club.id)]);

  return (
    <PageContainer width="wide" className="gap-6">
      <PageHeader back={{ href: `/c/${clubSlug}/sondages/${pollId}`, label: "Retour au sondage" }} title="Modifier le brouillon" />
      <AdminPollForm clubId={club.id} clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} categories={categories} groups={groups} teams={teams} initial={poll} />
    </PageContainer>
  );
}
