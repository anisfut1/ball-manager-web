import type { PollResultsDto } from "@/lib/api/polls";
import { StatCard, StatStrip } from "@/components/ui/StatCard";
import { expectedCount, formatDateTime, responseRate } from "./format";

/** Quatre chiffres : tout vient de `totals` (filtre inclus) ; « Sans réponse » = joignables sans réponse. */
export function ResultsStrip({ results, timezone, now = new Date() }: { results: PollResultsDto; timezone: string; now?: Date }) {
  const { totals, reminders } = results;
  const next = reminders.nextAllowedAt;
  const nextText = reminders.used >= reminders.max ? "limite atteinte" : next && Date.parse(next) > now.getTime() ? `prochaine possible le ${formatDateTime(next, timezone)}` : "maintenant";
  return (
    <StatStrip label="Chiffres des réponses">
      <div data-testid="stat-answered">
        <StatCard bare label="Ont répondu" value={totals.answered} hint={`sur ${expectedCount(totals.answered, totals.noResponse)} attendus, ${responseRate(totals.answered, totals.noResponse)} %`} />
      </div>
      <div data-testid="stat-noResponse">
        <StatCard bare label="Sans réponse" value={totals.noResponse} tone="warning" hint="à relancer" />
      </div>
      <div data-testid="stat-unreachable">
        <StatCard bare label="Non joignables" value={totals.unreachableNoResponse} hint="sans compte rattaché" />
      </div>
      <div data-testid="stat-reminders">
        <StatCard bare label="Relances" value={`${reminders.used} / ${reminders.max}`} hint={nextText} />
      </div>
    </StatStrip>
  );
}
