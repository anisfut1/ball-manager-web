import type { Metadata } from "next";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import { PageContainer } from "@/components/ui/PageHeader";
import { AdminPollForm } from "@/features/polls/AdminPollForm";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

export const metadata: Metadata = { title: "Nouveau sondage" };

export default async function NewPollPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = await params;
  const club = await requireAnyClubRoleContext(clubSlug, POLL_MANAGER_ROLES);
  const [{ categories, groups }, teams] = await Promise.all([api.polls.categories(club.id), api.polls.teams(club.id)]);

  return (
    <PageContainer width="wide" className="gap-6">
      <AdminPollForm clubId={club.id} clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} categories={categories} groups={groups} teams={teams} />
    </PageContainer>
  );
}
