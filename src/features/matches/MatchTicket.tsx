import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Countdown } from "@/components/motion/Countdown";
import { TeamLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { clubSideLabel, journeeLabel, matchDateParts } from "./match-display";
import type { MatchCardClub } from "./MatchCard";

/** Jours restants, en mots : « aujourd'hui », « demain », « dans 4 jours ». */
function countdown(iso: string | null, now: Date): string | null {
  if (!iso) return null;
  const tz = "Europe/Paris";
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });
  const a = new Date(day(now));
  const b = new Date(day(new Date(iso)));
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  if (diff < 0) return null;
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  return `Dans ${diff} jours`;
}

/**
 * Le prochain match, en bloc nuit : les deux équipes face à face, l'heure au
 * centre comme sur le tableau de la salle, le compte à rebours en dessous.
 * Un seul par écran.
 */
export function MatchTicket({ match, href, club, eyebrow = "Prochain match", now = new Date(), className }: { match: MatchListItemDto; href: string; club: MatchCardClub; eyebrow?: string; now?: Date; className?: string }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const theirs = displayName(match.opponentName) || "Adversaire à confirmer";
  const home = match.isHome !== false;
  const when = countdown(match.matchDatetime, now);
  const meta = [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(" · ");
  const us = { name: ours, logoName: club.name, logoUrl: club.logoUrl, accent: true };
  const them = { name: theirs, logoName: match.opponentName ?? "?", logoUrl: match.opponentLogoUrl, accent: false };
  // Comme sur la feuille de match : l'équipe qui reçoit à gauche.
  const sides = home ? [us, them] : [them, us];

  return (
    <Link
      href={href}
      data-press
      aria-label={`${eyebrow} : ${ours} contre ${theirs}${parts ? `, ${parts.weekday} ${parts.day} ${parts.month} à ${parts.time}` : ""}`}
      className={cn("board group block p-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:p-7", className)}
      style={{ viewTransitionName: `match-${match.id}` }}
    >
      <div className="board-muted flex items-center justify-between gap-3 text-[13px]">
        <p className="min-w-0 truncate">
          <span className="font-medium text-foreground">{eyebrow}</span>
          {when ? <span> · {when}</span> : null}
        </p>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="capitalize">{parts ? `${parts.weekday} ${parts.day} ${parts.month}` : "Date à fixer"}</span>
          <ArrowUpRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 group-hover:text-foreground" />
        </span>
      </div>

      <div className="mx-auto mt-6 grid max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
        {sides.map((side, i) => (
          <div key={i} className={cn("flex min-w-0 flex-col items-center gap-2.5 text-center", i === 1 && "order-3")}>
            <TeamLogo name={side.logoName} src={side.logoUrl} size="lg" accent={side.accent} />
            <p className={cn("font-semibold tracking-[-0.02em] line-clamp-2 max-w-full text-balance text-[15px] [overflow-wrap:break-word] sm:text-2xl", side.accent ? "text-foreground" : "board-muted")}>{side.name}</p>
          </div>
        ))}
        <div className="order-2 flex flex-col items-center gap-1.5">
          <p className="type-numeric text-5xl leading-none text-foreground sm:text-7xl">{parts?.time ?? "--:--"}</p>
          <p className="board-muted text-[13px]">{home ? "Domicile" : "Extérieur"}</p>
        </div>
      </div>

      <p className="board-muted mt-5 flex min-w-0 items-center justify-center gap-1.5 text-[13px]">
        <MapPin aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
        <span className="truncate">{displayName(match.venueLabel) || "Salle à confirmer"}</span>
      </p>

      {match.matchDatetime ? <Countdown to={match.matchDatetime} className="mx-auto mt-5 max-w-md" /> : null}

      {meta ? <p className="board-dim mt-4 truncate text-center text-[13px]">{meta}</p> : null}
    </Link>
  );
}
