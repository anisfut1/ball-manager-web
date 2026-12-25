import Link from "next/link";
import { ChevronRight, Vote } from "lucide-react";
import type { PollDto } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { displayStatus, expectedCount, formatDateTime, pollHeading, responseRate, STATUS_LABELS, STATUS_TONES } from "./format";

/** « 12 / 38 attendus · 32 % » ; seulement « 38 joignables » si le back n'envoie pas encore `answered` et `noResponse`. */
function rateText(poll: PollDto): string | null {
  if (poll.reachable === null) return null;
  if (poll.answered === undefined || poll.noResponse === undefined) return `${poll.reachable} joignables`;
  return `${poll.answered} / ${expectedCount(poll.answered, poll.noResponse)} attendus · ${responseRate(poll.answered, poll.noResponse)} %`;
}

export function PollList({ polls, scope, clubSlug, timezone }: { polls: PollDto[]; scope: "club" | "team"; clubSlug: string; timezone: string }) {
  if (polls.length === 0) {
    return scope === "club" ? (
      <EmptyState
        icon={<Vote />}
        title="Aucun sondage du club"
        description="Posez une question à tous les licenciés, à des catégories ou au staff, puis suivez les réponses."
        action={
          <ButtonLink href={`/c/${clubSlug}/sondages/nouveau`} variant="primary">
            Créer un sondage
          </ButtonLink>
        }
      />
    ) : (
      <EmptyState icon={<Vote />} title="Aucun sondage d'équipe" description="Les coachs créent les sondages d'équipe depuis l'app ou le site. Ils apparaîtront ici dès leur envoi." />
    );
  }

  return (
    <ul className="surface-card divide-y divide-border overflow-hidden">
      {polls.map((poll) => {
        const status = displayStatus(poll);
        const rate = rateText(poll);
        const { heading, sub } = pollHeading(poll);
        return (
          <li key={poll.id}>
            <Link href={`/c/${clubSlug}/sondages/${poll.id}`} className="flex items-center gap-4 px-4 py-4 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:px-5">
              <div className="text-reflow flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="type-card text-foreground">{heading}</p>
                {sub ? <p className="text-reflow text-sm text-muted">{sub}</p> : null}
                <p className="type-meta">
                  {scope === "team" && poll.teams?.length ? `${poll.teams.map((t) => t.name).join(", ")} · ` : ""}
                  Clôture le {formatDateTime(poll.closesAt, timezone)}
                  {rate ? ` · ${rate}` : ""}
                </p>
              </div>
              <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>
              <ChevronRight aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
