import { redirect } from "next/navigation";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { hasAnyRole } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { displayStatus, formatDateTime, STATUS_LABELS, STATUS_TONES } from "@/features/polls/format";
import { PollResults } from "@/features/polls/PollResults";
import { parseCategories } from "@/features/polls/results";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

/**
 * Détail et résultats d'un sondage. Cette URL est aussi le lien des
 * notifications envoyées aux licenciés : un membre qui n'est ni `club_admin`
 * ni `correspondant_club` est redirigé vers le tableau de bord. Le lot 6
 * y remplacera la redirection par l'écran de réponse.
 */
export default async function PollDetailPage({ params, searchParams }: { params: Promise<{ clubSlug: string; pollId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug, pollId } = await params;
  const query = await searchParams;
  const club = await requireClubContext(clubSlug);
  if (!hasAnyRole(club.roles, POLL_MANAGER_ROLES)) redirect(`/c/${clubSlug}/dashboard`);

  const timezone = club.timezone || "Europe/Paris";
  const poll = await api.polls.get(club.id, pollId);
  const status = displayStatus(poll);
  const base = `/c/${clubSlug}/sondages`;
  const back = { href: base, label: "Sondages" };
  const scopeBadge = poll.scope === "team" && poll.teams?.length ? poll.teams.map((t) => t.name).join(", ") : "Vie du club";

  if (poll.status === "draft") {
    return (
      <PageContainer className="gap-6">
        <PageHeader
          back={back}
          title={poll.question}
          meta={<StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>}
          description={`Clôture le ${formatDateTime(poll.closesAt, timezone)}`}
          actions={
            <ButtonLink href={`${base}/${pollId}/modifier`} variant="secondary">
              Modifier
            </ButtonLink>
          }
        />
      </PageContainer>
    );
  }

  const selection = parseCategories(query.categories);
  const results = await api.polls.results(club.id, pollId, selection);
  // Les catégories proposées au filtre viennent des résultats non filtrés : sinon elles disparaîtraient une fois filtrées.
  const all = selection.length ? await api.polls.results(club.id, pollId) : results;
  const categoryOptions = all.byCategory.map((c) => ({ category: c.category, label: c.label }));

  return (
    <PageContainer className="gap-6">
      <PageHeader
        back={back}
        title={poll.question}
        meta={
          <>
            <StatusBadge tone="info">{scopeBadge}</StatusBadge>
            <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>
          </>
        }
        description={`Clôture le ${formatDateTime(poll.closesAt, timezone)}${poll.sentAt ? ` · envoyé le ${formatDateTime(poll.sentAt, timezone)}` : ""}`}
      />
      <PollResults results={results} categoryOptions={categoryOptions} timezone={timezone} />
    </PageContainer>
  );
}
