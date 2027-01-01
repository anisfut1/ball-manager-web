import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { StatusBadge } from "@/components/ui/Badge";
import { DataList } from "@/components/ui/DataList";
import { Notice } from "@/components/ui/Notice";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { DraftActions } from "@/features/polls/DraftActions";
import { ANSWER_TYPE_LABELS, audienceLabel, displayStatus, formatDateTime, plural, pollHeading, STATUS_LABELS, STATUS_TONES } from "@/features/polls/format";
import { PollDetail } from "@/features/polls/PollDetail";
import { canReopen } from "@/features/polls/reopen";
import { parseCategories } from "@/features/polls/results";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

export const metadata: Metadata = { title: "Sondage" };

/**
 * Détail et résultats d'un sondage (gestion du club). Les notifications envoyées aux
 * licenciés pointent vers l'espace licencié (`/public/{slug}/sondages/{id}`). Ce lien
 * `/c/…` peut encore arriver à un licencié (anciennes notifications, lien partagé) :
 * un membre qui n'est ni `club_admin` ni `correspondant_club` est redirigé vers le
 * tableau de bord.
 */
export default async function PollDetailPage({ params, searchParams }: { params: Promise<{ clubSlug: string; pollId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clubSlug, pollId } = await params;
  const query = await searchParams;
  const club = await requireClubContext(clubSlug);
  if (!hasAnyRole(club.roles, POLL_MANAGER_ROLES)) redirect(`/c/${clubSlug}/dashboard`);

  const timezone = club.timezone || "Europe/Paris";
  const poll = await api.polls.get(club.id, pollId);
  const status = displayStatus(poll);
  const { heading, sub } = pollHeading(poll);
  const back = { href: `/c/${clubSlug}/sondages`, label: "Sondages" };
  const badge = <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>;

  if (poll.status === "draft") {
    const lines: [string, string][] = [
      ["Réponse", `${ANSWER_TYPE_LABELS[poll.answerType]}${poll.options.length ? ` : ${poll.options.map((o) => o.label).join(", ")}` : ""}`],
      ["Pour", audienceLabel(poll.audience, poll.teams?.map((t) => t.name))],
      ["Fin", formatDateTime(poll.closesAt, timezone)],
      ["Relance automatique", poll.autoRemind ? "Oui" : "Non"],
      ["Résultats montrés à ceux qui ont répondu", poll.resultsVisibility === "respondents" ? "Oui" : "Non"],
    ];
    return (
      <PageContainer className="gap-6">
        <PageHeader back={back} title={heading} description={sub ?? undefined} meta={badge} />
        <section aria-label="Ce que contient le brouillon" className="surface-card flex flex-col gap-5 p-5 sm:p-6">
          {poll.details ? <p className="text-reflow whitespace-pre-line text-base text-foreground">{poll.details}</p> : null}
          <DataList items={lines.map(([label, value]) => ({ label, value }))} />
        </section>
        <DraftActions clubId={club.id} clubSlug={clubSlug} pollId={pollId} heading={heading} />
      </PageContainer>
    );
  }

  const selection = parseCategories(query.categories);
  // Les catégories proposées au filtre viennent des résultats non filtrés : sinon elles disparaîtraient une fois filtrées.
  const [all, filtered] = await Promise.all([api.polls.results(club.id, pollId), selection.length ? api.polls.results(club.id, pollId, selection) : null]);
  const audience = poll.scope === "team" ? poll.teams?.map((t) => t.name).join(", ") || "Sondage d'équipe" : audienceLabel(poll.audience, poll.teams?.map((t) => t.name));

  return (
    <PageContainer width="wide" className="gap-6">
      <PageHeader
        back={back}
        title={heading}
        description={sub ?? undefined}
        meta={
          <>
            {badge}
            <span className="text-sm text-muted">{[audience, poll.sentAt ? `envoyé le ${formatDateTime(poll.sentAt, timezone)}` : null].filter(Boolean).join(", ")}</span>
          </>
        }
      />
      {query.envoye === "1" ? (
        <Notice tone="success" live>
          Envoyé à {plural(all.totals.targeted, "personne")}, dont {plural(all.totals.reachable, "joignable")}.
        </Notice>
      ) : null}
      <PollDetail
        clubId={club.id}
        clubSlug={clubSlug}
        poll={{ id: pollId, heading, scope: poll.scope === "team" ? "team" : "club", closedAt: poll.closedAt, canReopen: canReopen(poll) }}
        results={filtered ?? all}
        categories={all.byCategory.map((c) => ({ category: c.category, label: c.label, count: c.targeted }))}
        timezone={timezone}
        answeredInAll={all.totals.answered}
        canExport={isClubAdmin(club.roles)}
      />
    </PageContainer>
  );
}
