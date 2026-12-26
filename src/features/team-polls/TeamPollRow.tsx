import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { TeamPollSummaryDto } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { expectedCount, formatDateTime, pollHeading, responseRate } from "@/features/polls/format";
import { teamPollsHref } from "./model";

/** Une ligne par sondage : titre, état, question, avancement des réponses, échéance. */
export function TeamPollRow({ poll, clubSlug, timezone, showTeams }: { poll: TeamPollSummaryDto; clubSlug: string; timezone: string; showTeams: boolean }) {
  const { heading, sub } = pollHeading(poll);
  const end = poll.open ? `Jusqu'au ${formatDateTime(poll.closesAt, timezone)}` : `Clos le ${formatDateTime(poll.closedAt ?? poll.closesAt, timezone)}`;
  return (
    <Link href={teamPollsHref(clubSlug, `/${poll.id}/resultats`)} data-press className="row-link flex items-center gap-4 px-4 py-4 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40 sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="type-card text-reflow text-foreground">{heading}</span>
          <StatusBadge size="sm" tone={poll.open ? "info" : "neutral"}>
            {poll.open ? "Ouvert" : "Clos"}
          </StatusBadge>
        </span>
        {sub ? <span className="text-reflow mt-0.5 block text-sm text-muted">{sub}</span> : null}
        <span className="mt-2 flex items-center gap-3">
          <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-muted">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${responseRate(poll.answered, poll.noResponse)}%` }} />
          </span>
          <span className="type-meta">
            {poll.answered}/{expectedCount(poll.answered, poll.noResponse)} réponses
          </span>
        </span>
        <span className="type-meta text-reflow mt-1 block">{[showTeams ? poll.teams.map((t) => t.name).join(", ") : null, end].filter(Boolean).join(" · ")}</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" />
    </Link>
  );
}
