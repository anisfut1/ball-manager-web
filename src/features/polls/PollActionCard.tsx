import { Vote } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { dayOf, timeOf } from "@/features/team-life/labels";
import { TodoRow, TodoTitle } from "@/features/team-life/TodoRow";
import { pollHeading } from "./format";

export type ClubPollCardAction = Extract<ActionCenterActionDto, { type: "CLUB_POLL" }>;

/** Tout le monde a répondu (rien à faire, la réponse reste modifiable). */
export function isPollDone(action: ClubPollCardAction): boolean {
  return action.people.every((p) => p.currentResponse !== null);
}

/** « Lina », « Lina et Adam », « Lina, Adam et Emma ». */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`;
}

/** Un sondage : une ligne par sondage, quel que soit le nombre de personnes suivies. Clos avant sa fin : lecture seule. */
export function PollActionCard({ action, timezone, href }: { action: ClubPollCardAction; timezone: string; href: string }) {
  const { poll } = action;
  const { heading, sub } = pollHeading(poll);
  const team = poll.scope === "team";
  const done = isPollDone(action);
  const closed = !action.open;
  const waiting = !closed && action.people.some((p) => p.reminded && p.currentResponse === null);
  return (
    <TodoRow
      at={null}
      timezone={timezone}
      icon={<Vote />}
      answers={
        <ButtonLink href={href} variant={done || closed ? "secondary" : "primary"} className="w-full">
          {closed ? "Voir le sondage" : done ? "Modifier ma réponse" : "Répondre"}
        </ButtonLink>
      }
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-3">
          <span className="text-[13px] text-muted">{team && poll.teamName ? poll.teamName : "Sondage du club"}</span>
          {closed ? <StatusBadge size="sm">Clos</StatusBadge> : null}
          {waiting ? (
            <StatusBadge size="sm" tone="accent">
              {team ? "Ton coach attend ta réponse" : "Le club attend ta réponse"}
            </StatusBadge>
          ) : null}
        </div>
        <TodoTitle>{heading}</TodoTitle>
        {sub ? <p className="text-reflow text-sm text-foreground">{sub}</p> : null}
        <p className="text-reflow text-[13px] text-muted">
          Pour {joinNames(action.people.map((p) => p.firstName))} · {closed ? "Visible jusqu'au" : "Jusqu'au"} {dayOf(poll.closesAt, timezone)} à {timeOf(poll.closesAt, timezone)}
        </p>
      </div>
    </TodoRow>
  );
}
