import Link from "next/link";
import { OutcomeBox } from "@/features/matches/MatchCard";
import { matchOutcome } from "@/features/matches/match-display";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import { displayName } from "@/lib/ui/display-name";

/** Derniers matchs joués par les équipes de la personne : à faire glisser sur téléphone, tous visibles sur ordinateur. */
export function RecentMatches({ results, teamNames, base, clubName }: { results: PublicHomeDto["recentResults"]; teamNames: string[]; base: string; clubName: string }) {
  if (results.length === 0) return null;
  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-2.5">
      <h2 id="results-title" className="text-base font-medium text-foreground">
        {teamNames.length === 1 ? `Derniers matchs ${teamNames[0]}` : "Derniers matchs de tes équipes"}
      </h2>
      <ul className="scrollbar-none -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-6">
        {results.map(({ match }) => {
          const ours = match.isHome === false ? match.scoreAway : match.scoreHome;
          const theirs = match.isHome === false ? match.scoreHome : match.scoreAway;
          return (
            <li key={match.id} className="w-36 shrink-0 lg:w-auto lg:min-w-0">
              <Link href={`${base}/matchs/${match.id}`} data-press className="surface-card block h-full p-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40">
                <span className="flex items-center justify-between gap-2">
                  <OutcomeBox outcome={matchOutcome(match) ?? "draw"} />
                  <span className="type-numeric text-lg text-foreground">
                    {ours}–{theirs}
                  </span>
                </span>
                <span className="mt-2 block truncate text-sm font-medium text-foreground">{match.teamName ?? clubName}</span>
                <span className="block truncate text-[13px] text-muted">
                  {match.isHome === false ? "à " : "contre "}
                  {displayName(match.opponentName)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
