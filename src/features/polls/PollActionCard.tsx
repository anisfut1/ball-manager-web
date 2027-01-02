import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { formatDay, pollHeading } from "./format";

export type ClubPollCardAction = Extract<ActionCenterActionDto, { type: "CLUB_POLL" }>;

/** Tout le monde a répondu (rien à faire, la réponse reste modifiable). */
export function isPollDone(action: ClubPollCardAction): boolean {
  return action.people.every((p) => p.currentResponse !== null);
}

/** Un sondage sur l'accueil : une ligne qui s'ouvre (plan 42). Clos avant sa fin : lecture seule. */
export function PollActionCard({ action, timezone, href }: { action: ClubPollCardAction; timezone: string; href: string }) {
  const { poll } = action;
  const { heading, sub } = pollHeading(poll);
  const team = poll.scope === "team";
  const day = formatDay(poll.closesAt, timezone);
  const waiting = action.open && action.people.some((p) => p.reminded && p.currentResponse === null);
  return (
    <Link href={href} data-press className="row-link flex min-h-16 items-center gap-3 py-3">
      <span className="min-w-0 flex-1">
        <span className="text-reflow block font-semibold text-foreground">
          Sondage{team && poll.teamName ? ` ${poll.teamName}` : ""} : {heading}
        </span>
        {sub ? <span className="text-reflow block text-sm text-foreground">{sub}</span> : null}
        {waiting ? <span className="block text-sm font-medium text-accent-text">{team ? "Ton coach attend ta réponse" : "Le club attend ta réponse"}</span> : null}
        <span className="text-reflow block text-sm text-muted">{!action.open ? `Clos, visible jusqu'au ${day}` : isPollDone(action) ? `Réponse donnée, modifiable jusqu'au ${day}` : `À répondre avant le ${day}`}</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}
