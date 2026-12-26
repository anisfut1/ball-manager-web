import { redirect } from "next/navigation";
import { requireClubContext } from "@/lib/tenancy/club-context";
import { hasAnyRole, isClubAdmin } from "@/lib/permissions/roles";
import { api } from "@/lib/api/server";
import { StatusBadge } from "@/components/ui/Badge";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { ANSWER_TYPE_LABELS, audienceLabel, displayStatus, formatDateTime, pollHeading, STATUS_LABELS, STATUS_TONES } from "@/features/polls/format";
import { BrowserDraftActions, BrowserPollActions, BrowserRecipients, BrowserResultsVisibility } from "@/features/polls/BrowserPanels";
import { PollResults } from "@/features/polls/PollResults";
import { canReopen } from "@/features/polls/reopen";
import { ReminderHistory } from "@/features/polls/ReminderHistory";
import { parseCategories } from "@/features/polls/results";
import { POLL_MANAGER_ROLES } from "@/features/polls/roles";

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
  const withSub = (text: string) => (sub ? <><span className="block text-foreground">{sub}</span><span className="block">{text}</span></> : text);
  const base = `/c/${clubSlug}/sondages`;
  const back = { href: base, label: "Sondages" };
  const scopeBadge = poll.scope === "team" && poll.teams?.length ? poll.teams.map((t) => t.name).join(", ") : "Club";

  if (poll.status === "draft") {
    return (
      <PageContainer className="gap-6">
        <PageHeader
          back={back}
          title={heading}
          meta={<StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>}
          description={withSub(`Clôture le ${formatDateTime(poll.closesAt, timezone)}`)}
          actions={<BrowserDraftActions clubId={club.id} clubSlug={clubSlug} pollId={pollId} />}
        />
        <section aria-label="Résumé du brouillon" className="surface-card flex flex-col gap-3 p-4 text-sm sm:p-6">
          {poll.details ? <p className="text-foreground">{poll.details}</p> : null}
          <p className="text-muted">
            {ANSWER_TYPE_LABELS[poll.answerType]}
            {poll.options.length ? ` : ${poll.options.map((o) => o.label).join(", ")}` : ""}
          </p>
          <p className="text-muted">
            Destinataires : {audienceLabel(poll.audience)}
          </p>
          <p className="text-muted">Relance automatique : {poll.autoRemind ? "oui" : "non"}</p>
          <p className="text-muted">Résultats montrés aux répondants : {poll.resultsVisibility === "respondents" ? "oui" : "non"}</p>
        </section>
      </PageContainer>
    );
  }

  const selection = parseCategories(query.categories);
  const results = await api.polls.results(club.id, pollId, selection);
  // Les catégories proposées au filtre viennent des résultats non filtrés : sinon elles disparaîtraient une fois filtrées.
  const all = selection.length ? await api.polls.results(club.id, pollId) : results;
  const categoryOptions = all.byCategory.map((c) => ({ category: c.category, label: c.label, count: c.targeted }));

  return (
    <PageContainer className="gap-6">
      <PageHeader
        back={back}
        title={heading}
        meta={
          <>
            <StatusBadge tone="info">{scopeBadge}</StatusBadge>
            <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>
          </>
        }
        description={withSub(`Clôture le ${formatDateTime(poll.closesAt, timezone)}${poll.sentAt ? ` · envoyé le ${formatDateTime(poll.sentAt, timezone)}` : ""}`)}
        actions={<BrowserPollActions clubId={club.id} clubSlug={clubSlug} pollId={pollId} scope={poll.scope === "team" ? "team" : "club"} open={poll.open} canReopen={canReopen(poll)} closesAt={poll.closesAt} canExport={isClubAdmin(club.roles)} timezone={timezone} results={results} />}
      />
      <BrowserResultsVisibility clubId={club.id} pollId={pollId} value={poll.resultsVisibility} />
      <PollResults results={results} categoryOptions={categoryOptions} timezone={timezone} />
      <BrowserRecipients clubId={club.id} pollId={pollId} results={results} timezone={timezone} open={poll.open} />
      <ReminderHistory reminders={results.reminders} nextAutoAt={results.nextAutoReminderAt} timezone={timezone} />
    </PageContainer>
  );
}
