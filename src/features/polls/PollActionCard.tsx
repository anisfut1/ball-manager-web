import { ArrowRight, Vote } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { ActionCenterActionDto } from "@/lib/api/teamLife";
import { dayOf, timeOf } from "@/features/team-life/labels";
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

/** Carte d'un sondage : une par sondage, quel que soit le nombre de personnes suivies. Clos avant sa fin : lecture seule. */
export function PollActionCard({ action, timezone, href }: { action: ClubPollCardAction; timezone: string; href: string }) {
  const { poll } = action;
  const { heading, sub } = pollHeading(poll);
  const team = poll.scope === "team";
  const done = isPollDone(action);
  const closed = !action.open;
  const waiting = !closed && action.people.some((p) => p.reminded && p.currentResponse === null);
  return (
    <Card className="flex flex-col gap-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-info-soft text-info [&_svg]:size-5">
          <Vote />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge size="sm" tone="info">
              {team && poll.teamName ? poll.teamName : "Sondage du club"}
            </StatusBadge>
            {closed ? <StatusBadge size="sm" tone="neutral">Clos</StatusBadge> : null}
            {waiting ? (
              <StatusBadge size="sm" tone="warning">
                {team ? "Ton coach attend ta réponse" : "Le club attend ta réponse"}
              </StatusBadge>
            ) : null}
          </div>
          <p className="text-reflow text-base font-medium leading-snug text-foreground">{heading}</p>
          {sub ? <p className="text-reflow mt-0.5 text-sm text-muted">{sub}</p> : null}
          <p className="type-meta mt-0.5">
            Pour {joinNames(action.people.map((p) => p.firstName))} · {closed ? "Visible jusqu'au" : "Jusqu'au"} {dayOf(poll.closesAt, timezone)} à {timeOf(poll.closesAt, timezone)}
          </p>
        </div>
      </div>
      <ButtonLink href={href} variant={done || closed ? "secondary" : "primary"} iconRight={<ArrowRight />} className="self-start">
        {closed ? "Voir le sondage" : done ? "Modifier ma réponse" : "Répondre"}
      </ButtonLink>
    </Card>
  );
}
