import type { TeamPollSummaryDto } from "@/lib/api/polls";
import { formatDay, pollHeading, untilLabel } from "@/features/polls/format";
import { PollCard } from "@/features/polls/PollCard";
import { teamPollsHref } from "./model";

/** Un sondage d'équipe dans une liste de l'espace licencié. */
export function TeamPollRow({ poll, clubSlug, timezone, showTeams }: { poll: TeamPollSummaryDto; clubSlug: string; timezone: string; showTeams: boolean }) {
  return (
    <PollCard
      href={teamPollsHref(clubSlug, `/${poll.id}/resultats`)}
      {...pollHeading(poll)}
      audience={showTeams ? poll.teams.map((t) => t.name).join(", ") : ""}
      state={poll.open ? { label: "Ouvert", tone: "success" } : { label: "Clos", tone: "neutral" }}
      end={poll.open ? untilLabel(poll.closesAt, timezone) : `Clos le ${formatDay(poll.closedAt ?? poll.closesAt, timezone)}`}
      answers={poll}
    />
  );
}
