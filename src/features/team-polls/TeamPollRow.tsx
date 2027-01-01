import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { TeamPollSummaryDto } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { expectedCount, formatDay, pollHeading, responseRate, untilLabel } from "@/features/polls/format";
import { teamPollsHref } from "./model";

/** Un sondage dans une liste : titre, état, question, avancement des réponses, échéance. */
export function TeamPollRow({ poll, clubSlug, timezone, showTeams }: { poll: TeamPollSummaryDto; clubSlug: string; timezone: string; showTeams: boolean }) {
  const { heading, sub } = pollHeading(poll);
  const end = poll.open ? untilLabel(poll.closesAt, timezone) : `Clos le ${formatDay(poll.closedAt ?? poll.closesAt, timezone)}`;
  const teams = showTeams ? poll.teams.map((t) => t.name).join(", ") : "";
  return (
    <Link href={teamPollsHref(clubSlug, `/${poll.id}/resultats`)} data-press className="row-link block px-5 py-[18px] transition-colors duration-[var(--duration-base)] hover:bg-surface-hover focus-visible:-outline-offset-2">
      <span className="flex items-start justify-between gap-3">
        <span className="text-reflow min-w-0 text-[17px] font-semibold leading-snug tracking-[-0.025em] text-foreground">{heading}</span>
        <StatusBadge size="sm" tone={poll.open ? "success" : "neutral"}>
          {poll.open ? "Ouvert" : "Clos"}
        </StatusBadge>
      </span>
      {sub ? <span className="text-reflow mt-0.5 block text-sm text-muted">{sub}</span> : null}
      {teams ? <span className="text-reflow mt-0.5 block text-sm text-muted">{teams}</span> : null}
      <span aria-hidden className="mt-3.5 block h-1.5 overflow-hidden rounded-full bg-surface-sunken">
        <span className="block h-full rounded-full bg-foreground" style={{ width: `${responseRate(poll.answered, poll.noResponse)}%` }} />
      </span>
      <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-foreground">
        <span className="type-numeric">
          <b className="font-semibold">{poll.answered}</b> réponse{poll.answered > 1 ? "s" : ""} sur {expectedCount(poll.answered, poll.noResponse)}
        </span>
        <span className="inline-flex items-center gap-1 text-muted">
          {end}
          <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
        </span>
      </span>
    </Link>
  );
}
