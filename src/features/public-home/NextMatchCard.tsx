import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { TeamLogo } from "@/components/ui/Logo";
import { Countdown } from "@/components/motion/Countdown";
// Même photo que la page d'accueil publique (licence et origine : Landing.tsx).
import hoop from "@/features/landing/panier.jpg";
import type { MatchCardClub } from "@/features/matches/MatchCard";
import { clubSideLabel, journeeLabel, matchDateParts } from "@/features/matches/match-display";
import type { MatchListItemDto } from "@/lib/api/matches";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

/** Le prochain match : une photo, l'affiche sur une plaque de verre, l'équipe qui reçoit à gauche (plans 38 et 42). */
export function NextMatchCard({ match, href, club, timezone, named = false, children }: { /** Écrit « Prochain match » sur la plaque, quand la page ne le dit pas ailleurs. */ named?: boolean; match: MatchListItemDto; href: string; club: MatchCardClub; timezone: string; /** Dans la même carte, sous la photo : ce qui attend la personne pour ce match. */ children?: ReactNode }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const title = `${ours} ${against(match.isHome, match.opponentName)}`;
  const day = match.matchDatetime ? new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(match.matchDatetime)) : null;
  const place = [displayName(match.venueLabel) || "Salle à confirmer", match.isHome === null ? null : match.isHome ? "à domicile" : "à l'extérieur"].filter(Boolean).join(", ");
  const detail = [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(", ");
  const us = <Side key="us" name={ours} logo={<TeamLogo name={club.name} src={club.logoUrl} size="lg" accent className="bg-white" />} />;
  const them = <Side key="them" name={displayName(match.opponentName) || "Adversaire à confirmer"} logo={<TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="lg" className="bg-white" />} />;

  return (
    <div className="surface-card enter @container flex flex-col overflow-hidden rounded-[var(--radius-xl)]">
      <Link
        href={href}
        data-press
        aria-label={`Prochain match : ${title}, ${[parts ? `${day} à ${parts.time}` : "date à fixer", place].join(", ")}`}
        className="relative isolate flex min-h-88 grow flex-col justify-between gap-10 overflow-hidden bg-photo p-3 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        style={{ viewTransitionName: `match-${match.id}` }}
      >
        <Image src={hoop} alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 340px, 100vw" className="-z-10 object-cover object-[50%_53%]" />
        <span className="w-fit rounded-full bg-white/90 empty:invisible px-3.5 py-2 text-[13px] font-semibold text-[#1d1d1f]">
          {match.matchDatetime ? (
            // « Dans » appartient au compte à rebours : le match commencé, la pastille disparaît tout entière.
            <Countdown inline to={match.matchDatetime} className="type-numeric before:content-['Dans_']" />
          ) : (
            "Prochain match"
          )}
        </span>
        <span className="flex flex-col items-center gap-2.5 rounded-[calc(var(--radius-xl)-10px)] bg-[rgb(20_14_10/0.68)] px-3.5 py-3.5 text-center text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.28)] backdrop-blur-xl">
          <span className="text-sm text-white/90">
            {named ? "Prochain match, " : null}
            {named ? (day ?? "date à fixer") : <span className="inline-block first-letter:uppercase">{day ?? "Date à fixer"}</span>}
            {parts ? `, ${parts.time}` : null}
          </span>
          {/* Comme sur la feuille de match : l'équipe qui reçoit d'abord. */}
          <span className="grid w-full max-w-sm grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)]">
            {match.isHome === false ? them : us}
            <span className="flex h-14 items-center justify-center text-[15px] text-white/85">vs</span>
            {match.isHome === false ? us : them}
          </span>
          <span className="flex max-w-full flex-col text-white/90">
            <span className="text-reflow text-sm">{place}</span>
            {detail ? <span className="text-reflow text-[13px]">{detail}</span> : null}
          </span>
        </span>
      </Link>
      {children}
    </div>
  );
}

function Side({ name, logo }: { name: string; logo: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1.5">
      {logo}
      <span className="text-reflow line-clamp-2 max-w-full text-[17px] font-semibold leading-[1.15] tracking-[-0.03em]">{name}</span>
    </span>
  );
}
