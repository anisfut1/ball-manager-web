import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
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
 * Le billet du prochain match : l'objet que le licencié garde en tête toute
 * la semaine. Talon à la couleur du club (jour et heure), perforation,
 * adversaire en clair. Un seul billet par écran.
 */
export function MatchTicket({ match, href, club, eyebrow = "Prochain match", now = new Date(), className }: { match: MatchListItemDto; href: string; club: MatchCardClub; eyebrow?: string; now?: Date; className?: string }) {
  const parts = matchDateParts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const theirs = displayName(match.opponentName) || "Adversaire à confirmer";
  const home = match.isHome !== false;
  const when = countdown(match.matchDatetime, now);
  const meta = [journeeLabel(match.journee), match.competitionName].filter(Boolean).join(" · ");

  return (
    <Link
      href={href}
      data-press
      aria-label={`${eyebrow} : ${ours} contre ${theirs}${parts ? `, ${parts.weekday} ${parts.day} ${parts.month} à ${parts.time}` : ""}`}
      className={cn("ticket group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent", className)}
      style={{ viewTransitionName: `match-${match.id}` }}
    >
      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">
            <span className="font-medium text-foreground">{eyebrow}</span>
            {when ? <span> · {when}</span> : null}
          </p>
          <ArrowUpRight aria-hidden strokeWidth={1.5} className="size-4 text-subtle transition-transform duration-[var(--duration-base)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamLogo name={club.name} src={club.logoUrl} size="md" accent />
            <p className="min-w-0 truncate text-xl font-medium text-foreground sm:text-2xl">{ours}</p>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="md" />
            <p className="min-w-0 text-reflow line-clamp-2 text-xl text-muted sm:text-2xl">
              <span className="text-subtle">{home ? "contre " : "à "}</span>
              {theirs}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1 text-sm text-muted">
          <span className="flex min-w-0 items-center gap-1.5">
            <MapPin aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" />
            <span className="truncate">{displayName(match.venueLabel) || "Salle à confirmer"}</span>
          </span>
          {meta ? <span className="truncate text-subtle">{meta}</span> : null}
        </div>
      </div>

      <div className="ticket-stub px-2 py-5 text-center">
        <span className="text-sm capitalize opacity-80">{parts?.weekday ?? "Date"}</span>
        <span className="font-[family-name:var(--font-data)] text-5xl leading-none font-medium sm:text-6xl">{parts?.day ?? "--"}</span>
        <span className="text-sm capitalize opacity-80">{parts?.month ?? "à fixer"}</span>
        <span className="mt-3 font-[family-name:var(--font-data)] text-xl leading-none font-medium">{parts?.time ?? "--:--"}</span>
      </div>
    </Link>
  );
}
