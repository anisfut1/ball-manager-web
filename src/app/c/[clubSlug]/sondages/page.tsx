import { Plus } from "lucide-react";
import { requireAnyClubRoleContext } from "@/lib/tenancy/club-context";
import { api } from "@/lib/api/server";
import type { PollScope } from "@/lib/api/polls";
import { ButtonLink } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PollDeletedToast } from "@/features/polls/PollDeletedToast";
import { PollList } from "@/features/polls/PollList";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

/** Sondages du club et des équipes (créés par les coachs), dans une seule liste ; `?scope=club` ou `?scope=team` la réduit. */
export default async function PollsPage({ params, searchParams }: { params: Promise<{ clubSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug } = await params;
  const { scope: rawScope } = await searchParams;
  const club = await requireAnyClubRoleContext(clubSlug, POLL_MANAGER_ROLES);
  const scope = rawScope === "team" || rawScope === "club" ? rawScope : null;
  const scopes: PollScope[] = scope ? [scope] : ["club", "team"];
  const polls = (await Promise.all(scopes.map((s) => api.polls.list(club.id, s)))).flat();
  const base = `/c/${clubSlug}/sondages`;

  return (
    <PageContainer className="gap-6">
      <PageHeader
        title="Sondages"
        description="Posez une question aux licenciés, suivez les réponses et relancez ceux qui n'ont pas répondu."
        actions={
          <ButtonLink href={`${base}/nouveau`} variant="primary" icon={<Plus />}>
            Nouveau sondage
          </ButtonLink>
        }
      />
      <SegmentedControl
        label="Type de sondage"
        className="self-start"
        items={[
          { href: base, label: "Tous", active: scope === null },
          { href: `${base}?scope=club`, label: "Club", active: scope === "club" },
          { href: `${base}?scope=team`, label: "Équipes", active: scope === "team" },
        ]}
      />
      <PollDeletedToast />
      <PollList polls={polls} scope={scope} clubSlug={clubSlug} timezone={club.timezone || "Europe/Paris"} />
    </PageContainer>
  );
}
