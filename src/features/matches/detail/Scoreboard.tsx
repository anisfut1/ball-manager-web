import { CalendarDays, Clock } from "lucide-react";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { CountUp } from "@/components/motion/CountUp";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { displayName } from "@/lib/ui/display-name";
import { OutcomeBox } from "../MatchCard";
import { formatMatchLongDate, journeeLabel, matchDateParts, hasResult, matchOutcome, matchStatusBadge, sideBadge } from "../match-display";

export interface ScoreboardTeam {
  name: string;
  /** Nom servant au monogramme (club plutôt qu'équipe). */
  logoName: string;
  logoUrl: string | null;
  isClub: boolean;
}

function TeamColumn({ team, align, sideLabel, dim }: { team: ScoreboardTeam; align: "start" | "end"; sideLabel: string; dim: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-3 text-center sm:flex-row sm:gap-4", align === "end" ? "sm:flex-row-reverse sm:text-right" : "sm:text-left")}>
      <TeamLogo name={team.logoName} src={team.logoUrl} size="lg" accent={team.isClub} className="sm:size-16" />
      <div className="flex min-w-0 max-w-full flex-col gap-1 [overflow-wrap:break-word]">
        <p className="board-dim hidden text-[13px] sm:block">{sideLabel}</p>
        <p className={cn("font-semibold tracking-[-0.02em] text-balance text-[13px] sm:text-2xl", dim ? "board-muted" : "text-foreground")}>{team.name}</p>
      </div>
    </div>
  );
}

function Score({ value, lead }: { value: number; lead: boolean }) {
  return (
    <span className="relative inline-flex flex-col items-center">
      <CountUp value={value} className={lead ? "text-foreground" : "board-dim"} />
      {/* Le trait sous le score gagnant : la flèche de possession du tableau */}
      <span aria-hidden className={cn("enter mt-2 h-1 w-8 rounded-full sm:w-12", lead ? "bg-accent" : "bg-transparent")} />
    </span>
  );
}

/**
 * Le tableau d'affichage de la salle (moment de l'écran) : panneau sombre de
 * bout en bout, chiffres condensés qui se comptent à l'ouverture, trait à la
 * couleur du club sous le score gagnant.
 */
export function Scoreboard({ match, home, away }: { match: MatchDetailsDto; home: ScoreboardTeam; away: ScoreboardTeam }) {
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const parts = matchDateParts(match.matchDatetime);
  const longDate = formatMatchLongDate(match.matchDatetime);
  const status = matchStatusBadge(match.status);
  const side = sideBadge(match.isHome);
  const outcome = matchOutcome(match);
  const journee = journeeLabel(match.journee);
  const homeWon = played && (match.scoreHome ?? 0) > (match.scoreAway ?? 0);
  const awayWon = played && (match.scoreAway ?? 0) > (match.scoreHome ?? 0);

  return (
    <section aria-label="Tableau de marque" className="board enter overflow-hidden" style={{ viewTransitionName: `match-${match.id}` }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-8">
        <p className="board-muted min-w-0 truncate text-[13px]">{[match.competitionName, journee, match.numero ? `Rencontre n° ${match.numero}` : null].filter(Boolean).join(" · ") || "Rencontre"}</p>
        <div className="board-muted flex items-center gap-3 text-[13px]">
          {side ? <span>{side.label}</span> : null}
          {status ? <span>{status.label}</span> : null}
          {played && outcome ? <OutcomeBox outcome={outcome} /> : null}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-8 sm:gap-8 sm:px-8 sm:py-14">
        <TeamColumn team={home} align="start" sideLabel="Domicile" dim={awayWon} />
        <div className="flex flex-col items-center gap-3 px-1">
          {played ? (
            <p className="type-numeric flex items-start gap-2 text-5xl leading-none sm:gap-6 sm:text-8xl" aria-label={`${match.scoreHome} à ${match.scoreAway}`}>
              <Score value={match.scoreHome ?? 0} lead={homeWon || !awayWon} />
              <span aria-hidden className="board-dim text-2xl leading-[1.9] sm:text-5xl">:</span>
              <Score value={match.scoreAway ?? 0} lead={awayWon || !homeWon} />
            </p>
          ) : (
            <p className="type-numeric text-5xl leading-none text-foreground sm:text-8xl">{parts?.time ?? "--:--"}</p>
          )}
          <p className="board-muted text-[13px]">{played ? (hasResult(match) ? "Score final" : "Sans résultat") : parts ? "Heure du match" : "Horaire à confirmer"}</p>
        </div>
        <TeamColumn team={away} align="end" sideLabel="Extérieur" dim={homeWon} />
      </div>

      <div className="board-muted flex flex-col gap-2 border-t border-border px-4 py-3 text-[13px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:px-8">
        <span className="flex items-center gap-2">
          <CalendarDays aria-hidden strokeWidth={1.5} className="size-4" />
          <span className="first-letter:uppercase">{longDate ?? "Date à confirmer"}</span>
        </span>
        {parts ? (
          <span className="flex items-center gap-2">
            <Clock aria-hidden strokeWidth={1.5} className="size-4" />
            {parts.time}
          </span>
        ) : null}
        {/* L'épingle vient de GymAddressLink : même trait et même écart (8 px) que les icônes voisines. */}
        <div className="flex min-w-0 items-center [&_svg]:mr-1 [&_svg]:[stroke-width:1.5]">
          {displayName(match.venueLabel) || match.venueAddress?.trim() ? (
            <GymAddressLink label={displayName(match.venueLabel)} address={match.venueAddress} side="top" className="truncate" />
          ) : (
            <GymAddressLink address={null} label="Lieu à confirmer" className="truncate" />
          )}
        </div>
      </div>
    </section>
  );
}
