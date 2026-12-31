import Link from "next/link";
import { StatusBadge } from "@/components/ui/Badge";
import { SectionHeader } from "@/components/ui/PageHeader";
import { MatchScore } from "@/features/matches/MatchScore";
import { matchOutcome, outcomeWord } from "@/features/matches/match-display";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import { displayName } from "@/lib/ui/display-name";

/** Derniers matchs joués par les équipes de la personne : à faire glisser sur téléphone, par trois sur ordinateur. */
export function RecentMatches({ results, base, clubName }: { results: PublicHomeDto["recentResults"]; base: string; clubName: string }) {
  if (results.length === 0) return null;
  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-3">
      <SectionHeader id="results-title" title="Derniers matchs" />
      <ul className="scrollbar-none -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3">
        {results.map(({ match }) => {
          const outcome = matchOutcome(match);
          const word = outcomeWord(outcome);
          return (
            <li key={match.id} className="w-40 shrink-0 lg:w-auto lg:min-w-0">
              <Link href={`${base}/matchs/${match.id}`} data-press className="surface-card flex h-full flex-col gap-1.5 p-4 transition-colors hover:bg-surface-hover">
                {/* Le club qui reçoit à gauche. */}
                <MatchScore home={match.scoreHome} away={match.scoreAway} className="text-xl" />
                <span className="text-reflow flex-1 text-sm leading-snug text-muted">
                  {match.teamName ?? clubName} {match.isHome === false ? "à" : "contre"} {displayName(match.opponentName)}
                </span>
                {word ? (
                  <StatusBadge size="sm" tone={outcome === "win" ? "success" : "neutral"}>
                    {word.charAt(0).toUpperCase() + word.slice(1)}
                  </StatusBadge>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
