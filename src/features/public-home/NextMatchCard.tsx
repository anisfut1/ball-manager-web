import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Countdown } from "@/components/motion/Countdown";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import type { MatchCardClub } from "@/features/matches/MatchCard";
import { clubSideLabel, journeeLabel, matchDateParts } from "@/features/matches/match-display";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";

/** Le prochain match en haut de l'accueil : les mêmes informations que `MatchTicket`, en trois lignes. */
export function NextMatchCard({ match, href, club }: { match: MatchListItemDto; href: string; club: MatchCardClub }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const theirs = displayName(match.opponentName) || "Adversaire à confirmer";
  const us = { name: ours, logoName: club.name, logoUrl: club.logoUrl, accent: true };
  const them = { name: theirs, logoName: match.opponentName ?? "?", logoUrl: match.opponentLogoUrl, accent: false };
  // Comme sur la feuille de match : l'équipe qui reçoit d'abord.
  const sides = match.isHome === false ? [them, us] : [us, them];
  const place = [displayName(match.venueLabel) || "Salle à confirmer", journeeLabel(match.journee), match.competitionName].filter(Boolean).join(" · ");

  return (
    <Link
      href={href}
      data-press
      aria-label={`Prochain match : ${ours} contre ${theirs}${parts ? `, ${parts.weekday} ${parts.day} ${parts.month} à ${parts.time}` : ""}`}
      className="board enter group block p-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:px-6"
      style={{ viewTransitionName: `match-${match.id}` }}
    >
      <span className="board-muted flex items-baseline justify-between gap-3 text-[13px]">
        <span>
          <span className="font-medium text-foreground">Prochain match</span> · <span className="capitalize">{parts ? `${parts.weekday} ${parts.day} ${parts.month}` : "Date à fixer"}</span>
        </span>
        {match.matchDatetime ? <Countdown inline to={match.matchDatetime} className="type-numeric shrink-0 tabular-nums" /> : null}
      </span>
      <span className="mt-3 flex items-center gap-4">
        <span className="shrink-0 text-center">
          <span className="type-numeric block text-4xl leading-none text-foreground">{parts?.time ?? "--:--"}</span>
          {match.isHome === null ? null : <span className="mt-1 block text-[13px]">{match.isHome ? "Domicile" : "Extérieur"}</span>}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {sides.map((side) => (
            <span key={side.accent ? "us" : "them"} className="flex min-w-0 items-center gap-2">
              <TeamLogo name={side.logoName} src={side.logoUrl} size="xs" accent={side.accent} />
              <span className={cn("truncate text-[15px] font-medium", side.accent ? "text-foreground" : "board-muted")}>{side.name}</span>
            </span>
          ))}
        </span>
        <ArrowRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 shrink-0 text-foreground" />
      </span>
      <span className="board-muted text-reflow mt-3 block text-[13px]">{place}</span>
    </Link>
  );
}
