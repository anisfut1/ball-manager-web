import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { TeamLogo } from "@/components/ui/Logo";
import { Countdown } from "@/components/motion/Countdown";
// Même photo que la page d'accueil publique (licence et origine : Landing.tsx).
import hoop from "@/features/landing/panier.jpg";
import type { MatchCardClub } from "@/features/matches/MatchCard";
import { clubSideLabel, journeeLabel, matchDateParts } from "@/features/matches/match-display";
import type { MatchListItemDto } from "@/lib/api/matches";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

/** Le prochain match : une photo, et tout ce qu'il faut savoir sur une plaque de verre (plan 38). */
export function NextMatchCard({ match, href, club, timezone, named = false }: { /** Écrit « Prochain match » sur la plaque, quand la page ne le dit pas ailleurs. */ named?: boolean; match: MatchListItemDto; href: string; club: MatchCardClub; timezone: string }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const title = `${ours} ${against(match.isHome, match.opponentName)}`;
  const day = match.matchDatetime ? new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(match.matchDatetime)) : null;
  const place = [displayName(match.venueLabel) || "Salle à confirmer", match.isHome === null ? null : match.isHome ? "à domicile" : "à l'extérieur"].filter(Boolean).join(", ");
  const detail = [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(", ");

  return (
    <Link
      href={href}
      data-press
      aria-label={`Prochain match : ${title}${parts ? `, ${day} à ${parts.time}` : ""}`}
      className="enter relative isolate flex min-h-80 flex-col justify-between gap-16 overflow-hidden rounded-[var(--radius-xl)] bg-photo p-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
      style={{ viewTransitionName: `match-${match.id}` }}
    >
      <Image src={hoop} alt="" fill sizes="(min-width: 1024px) 340px, 100vw" className="-z-10 object-cover object-[50%_30%]" />
      <span className="flex items-start justify-between gap-3">
        <span className="w-fit rounded-full bg-white/90 empty:invisible px-3.5 py-2 text-[13px] font-semibold text-[#1d1d1f]">
          {match.matchDatetime ? (
            // « Dans » appartient au compte à rebours : le match commencé, la pastille disparaît tout entière.
            <Countdown inline to={match.matchDatetime} className="type-numeric before:content-['Dans_']" />
          ) : (
            "Prochain match"
          )}
        </span>
        {/* Comme sur la feuille de match : l'équipe qui reçoit d'abord. */}
        <span className={cn("flex shrink-0 gap-1.5 [&>*]:ring-2 [&>*]:ring-white/80", match.isHome === false && "flex-row-reverse")}>
          <TeamLogo name={club.name} src={club.logoUrl} size="sm" accent />
          <TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="sm" />
        </span>
      </span>
      <span className="flex flex-col gap-1 rounded-[calc(var(--radius-xl)-10px)] bg-[rgb(20_14_10/0.62)] px-4 py-3.5 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] backdrop-blur-xl">
        <span className="text-[13px] font-medium text-white/85">
          {named ? "Prochain match, " : null}
          {named ? (day ?? "date à fixer") : <span className="inline-block first-letter:uppercase">{day ?? "Date à fixer"}</span>}
          {parts ? `, ${parts.time}` : null}
        </span>
        <span className="text-reflow text-[21px] font-semibold leading-[1.15] tracking-[-0.03em]">
          {title}
        </span>
        <span className="text-reflow mt-0.5 flex items-start gap-1.5 text-[13px] text-white/85 [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
          <MapPin aria-hidden />
          <span>{place}</span>
        </span>
        {detail ? <span className="text-reflow text-[13px] text-white/85">{detail}</span> : null}
      </span>
    </Link>
  );
}
