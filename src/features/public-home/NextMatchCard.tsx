import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { TeamLogo } from "@/components/ui/Logo";
import { Countdown } from "@/components/motion/Countdown";
// Même photo que la page d'accueil publique (licence et origine : Landing.tsx).
import hoop from "@/features/landing/panier.jpg";
import type { MatchCardClub } from "@/features/matches/MatchCard";
import { clubSideLabel, matchDateParts } from "@/features/matches/match-display";
import type { MatchListItemDto } from "@/lib/api/matches";
import { against } from "@/lib/ui/against";
import { displayName, shortTeam, venueName } from "@/lib/ui/display-name";

/** Le prochain match : une photo, dont le bas s'assombrit sous l'affiche, sans cadre ; l'équipe qui reçoit à gauche (plan 42). Adresse, journée et division : sur la fiche. */
export function NextMatchCard({ match, href, club, timezone, named = false, children }: { /** Écrit « Prochain match » sur la plaque, quand la page ne le dit pas ailleurs. */ named?: boolean; match: MatchListItemDto; href: string; club: MatchCardClub; timezone: string; /** Dans la même carte, sous la photo : ce qui attend la personne pour ce match. */ children?: ReactNode }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = shortTeam(clubSideLabel(match, club.name));
  const title = `${ours} ${against(match.isHome, match.opponentName)}`;
  const day = match.matchDatetime ? new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(match.matchDatetime)) : null;
  const place = [venueName(match.venueLabel) || "Salle à confirmer", match.isHome === null ? null : match.isHome ? "à domicile" : "à l'extérieur"].filter(Boolean).join(", ");
  const us = <Side key="us" name={ours} logo={<TeamLogo name={club.name} src={club.logoUrl} size="lg" accent className="bg-white" />} />;
  const them = <Side key="them" name={displayName(match.opponentName) || "Adversaire à confirmer"} logo={<TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="lg" className="bg-white" />} />;

  return (
    <div className="surface-card enter @container flex flex-col overflow-hidden rounded-[var(--radius-xl)]">
      <Link
        href={href}
        data-press
        aria-label={`Prochain match : ${title}, ${[parts ? `${day} à ${parts.time}` : "date à fixer", place].join(", ")}`}
        className="relative isolate flex grow flex-col overflow-hidden bg-[#120d0a] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        style={{ viewTransitionName: `match-${match.id}` }}
      >
        {/* Calée en haut, toujours à la même échelle : des noms longs allongent la carte vers le bas, jamais sur le ballon. */}
        <span className="absolute inset-x-0 top-0 -z-10 mt-[-25%] aspect-2/3">
          <Image src={hoop} alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 480px, 100vw" className="object-cover" />
        </span>
        <span className="aspect-9/4 grow p-3">
          <span className="inline-block w-fit rounded-full bg-white/90 empty:invisible px-3.5 py-2 text-[13px] font-semibold text-[#1d1d1f]">
            {match.matchDatetime ? (
              // « Dans » appartient au compte à rebours : le match commencé, la pastille disparaît tout entière.
              <Countdown inline to={match.matchDatetime} className="type-numeric before:content-['Dans_']" />
            ) : (
              "Prochain match"
            )}
          </span>
        </span>
        <span aria-hidden className="h-11 bg-linear-to-b from-[rgb(18_13_10/0)] to-[rgb(18_13_10/0.8)]" />
        <span className="flex flex-col items-center gap-3 bg-linear-to-b from-[rgb(18_13_10/0.8)] via-[rgb(18_13_10/0.86)] via-60% to-[rgb(18_13_10)] px-3.5 pb-4 text-center text-white">
          <span className="text-[15px] font-semibold tracking-[-0.02em]">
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
          <span className="text-reflow max-w-full text-sm text-white/90">{place}</span>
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
