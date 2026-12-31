import { CalendarDays, Clock } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { CountUp } from "@/components/motion/CountUp";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { displayName } from "@/lib/ui/display-name";
import { formatMatchLongDate, journeeLabel, matchDateParts, hasResult, matchOutcome, matchStatusBadge } from "../match-display";

export interface ScoreboardTeam {
  name: string;
  /** Nom servant au monogramme (club plutôt qu'équipe). */
  logoName: string;
  logoUrl: string | null;
  isClub: boolean;
}

function TeamColumn({ team, align, sideLabel }: { team: ScoreboardTeam; align: "start" | "end"; sideLabel: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-3 text-center sm:gap-5", align === "end" ? "sm:flex-row sm:text-left" : "sm:flex-row-reverse sm:text-right")}>
      <TeamLogo name={team.logoName} src={team.logoUrl} size="lg" accent={team.isClub} className="sm:size-[4.5rem]" />
      <div className="flex min-w-0 max-w-full flex-col gap-0.5 [overflow-wrap:break-word]">
        <p className="text-balance text-[15px] font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[1.375rem]">{team.name}</p>
        <p className="text-[13px] text-muted sm:text-sm">{sideLabel}</p>
      </div>
    </div>
  );
}

function Score({ value, lost }: { value: number; lost: boolean }) {
  return <CountUp value={value} className={lost ? "text-subtle" : "text-foreground"} />;
}

/**
 * Haut de la fiche : les deux équipes, celle qui reçoit à gauche, et le score au milieu (l'heure avant le match), sur
 * une lueur à la couleur du club. Le perdant est en gris.
 */
export function Scoreboard({ match, home, away }: { match: MatchDetailsDto; home: ScoreboardTeam; away: ScoreboardTeam }) {
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const parts = matchDateParts(match.matchDatetime);
  const longDate = formatMatchLongDate(match.matchDatetime);
  const status = matchStatusBadge(match.status);
  const outcome = matchOutcome(match);
  const journee = journeeLabel(match.journee);
  const homeWon = played && (match.scoreHome ?? 0) > (match.scoreAway ?? 0);
  const awayWon = played && (match.scoreAway ?? 0) > (match.scoreHome ?? 0);

  return (
    <section aria-label="Tableau de marque" className="club-glow enter flex flex-col gap-6 pt-1 sm:gap-8" style={{ viewTransitionName: `match-${match.id}` }}>
      <p className="text-balance text-center text-sm text-muted sm:text-[15px]">{[match.competitionName, journee, match.numero ? `Rencontre n° ${match.numero}` : null].filter(Boolean).join(", ") || "Rencontre"}</p>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-10">
        <TeamColumn team={home} align="start" sideLabel="Domicile" />
        <div className="flex flex-col items-center gap-3 px-1">
          {played ? (
            <p className="type-numeric flex items-center gap-1.5 text-[2.75rem] font-semibold leading-none tracking-[-0.055em] sm:gap-4 sm:text-[5.5rem]" aria-label={`${match.scoreHome} à ${match.scoreAway}`}>
              <Score value={match.scoreHome ?? 0} lost={awayWon} />
              <span aria-hidden className="font-normal text-[#c3c3c8]">
                :
              </span>
              <Score value={match.scoreAway ?? 0} lost={homeWon} />
            </p>
          ) : (
            <p className="type-numeric text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-foreground sm:text-[5.5rem]">{parts?.time ?? "--:--"}</p>
          )}
          {status ? <StatusBadge tone={status.tone}>{status.label}</StatusBadge> : null}
          {played && outcome ? <StatusBadge tone={outcome === "win" ? "success" : "neutral"}>{outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Nul"}</StatusBadge> : null}
          {status || (played && outcome) ? null : <p className="text-sm text-muted">{played ? (hasResult(match) ? "Score final" : "Sans résultat") : parts ? "Heure du match" : "Horaire à confirmer"}</p>}
        </div>
        <TeamColumn team={away} align="end" sideLabel="Extérieur" />
      </div>

      <div className="flex flex-col items-center gap-x-6 gap-y-1.5 text-sm text-muted sm:flex-row sm:flex-wrap sm:justify-center sm:text-[15px]">
        <span className="flex items-center gap-2">
          <CalendarDays aria-hidden strokeWidth={1.8} className="size-4" />
          <span className="first-letter:uppercase">{longDate ?? "Date à confirmer"}</span>
        </span>
        {parts ? (
          <span className="flex items-center gap-2">
            <Clock aria-hidden strokeWidth={1.8} className="size-4" />
            {parts.time}
          </span>
        ) : null}
        {/* L'épingle vient de GymAddressLink : même trait et même écart (8 px) que les icônes voisines. */}
        <div className="flex min-w-0 max-w-full items-center [&_svg]:mr-1 [&_svg]:[stroke-width:1.8]">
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
