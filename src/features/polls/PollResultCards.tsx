import { ArrowRight, BarChart3 } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/PageHeader";
import type { ActionCenterDto } from "@/lib/api/teamLife";
import { dayOf } from "@/features/team-life/labels";
import { plural, pollHeading } from "./format";

/** Accueil, « Résultats de sondages » : seulement ceux que le club ou le coach a ouverts aux répondants (l'API décide). */
export function PollResultCards({ results, clubSlug, timezone }: { results: ActionCenterDto["pollResults"]; clubSlug: string; timezone: string }) {
  if (results.length === 0) return null;
  return (
    <section aria-labelledby="poll-results-title" className="flex flex-col gap-3">
      <SectionHeader id="poll-results-title" title="Résultats de sondages" />
      <ul className="flex flex-col gap-3">
        {results.map(({ poll, endedAt, answered }) => {
          const { heading, sub } = pollHeading(poll);
          return (
            <li key={poll.id}>
              <Card className="flex flex-col gap-3.5">
                <div className="flex items-start gap-3">
                  <span aria-hidden className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-info-soft text-info [&_svg]:size-5">
                    <BarChart3 />
                  </span>
                  <div className="min-w-0 flex-1">
                    <StatusBadge size="sm" tone="info">
                      {poll.scope === "team" ? (poll.teamName ?? "Sondage de l'équipe") : "Sondage du club"}
                    </StatusBadge>
                    <p className="text-reflow mt-1.5 text-base font-medium leading-snug text-foreground">{heading}</p>
                    {sub ? <p className="text-reflow mt-0.5 text-sm text-muted">{sub}</p> : null}
                    <p className="type-meta mt-0.5">
                      Terminé {dayOf(endedAt, timezone)} · {plural(answered, "réponse")}
                    </p>
                  </div>
                </div>
                <ButtonLink href={`/public/${clubSlug}/sondages/${poll.id}`} variant="secondary" iconRight={<ArrowRight />} className="self-start" aria-label={`Voir les résultats : ${heading}`}>
                  Voir les résultats
                </ButtonLink>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
