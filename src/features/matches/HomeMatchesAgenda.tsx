import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { TeamLogo } from "@/components/ui/Logo";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { OutcomeBox, type MatchCardClub } from "./MatchCard";
import { clubSideLabel, derogationBadge, matchDateParts, matchOutcome, matchReference, matchStatusBadge } from "./match-display";
import { groupByVenue } from "./venue-groups";

function dayLabel(iso: string | null): string {
  if (!iso) return "Date à confirmer";
  const label = new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Une ligne du planning de salle : heure, affiche, score. `details` (page
 * Matchs) ajoute le numéro, la journée et la compétition, et surtout le
 * report ou l'annulation : une heure maintenue pour un match annulé ferait
 * déplacer une famille pour rien.
 */
export function TimelineRow({ match, href, club, showVenue = false, lead = "time", details = false }: { match: MatchListItemDto; href: string; club: MatchCardClub; showVenue?: boolean; lead?: "time" | "date"; details?: boolean }) {
  const parts = matchDateParts(match.matchDatetime);
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const outcome = matchOutcome(match);
  const ours = played ? (match.isHome === false ? match.scoreAway : match.scoreHome) : null;
  const theirs = played ? (match.isHome === false ? match.scoreHome : match.scoreAway) : null;
  const opponent = displayName(match.opponentName) || "Adversaire à confirmer";
  const status = details ? matchStatusBadge(match.status) : null;
  const derogation = details && club.showDerogation ? derogationBadge(match.derogationStatus) : null;
  const calledOff = details && (match.status === "postponed" || match.status === "cancelled");
  const reference = details ? matchReference(match) : "";
  return (
    <Link
      href={href}
      data-press
      aria-label={`${clubSideLabel(match, club.name)} contre ${opponent}${parts ? ` à ${parts.time}` : ""}${played ? `, score ${ours} à ${theirs}` : ""}${status ? `, ${status.label.toLowerCase()}` : ""}${derogation ? `, ${derogation.label.toLowerCase()}` : ""}`}
      className="row-link group grid grid-cols-[56px_minmax(0,1fr)_auto] items-start gap-x-4 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:px-5"
    >
      {lead === "date" ? (
        <span className="flex flex-col pt-0.5 leading-none">
          <span className="type-numeric text-xl text-foreground">{parts?.day ?? "--"}</span>
          <span className="mt-1 text-[13px] text-muted">{parts?.month ?? ""}</span>
        </span>
      ) : (
        <span className={cn("type-numeric pt-0.5 text-xl leading-none", calledOff ? "text-subtle line-through" : "text-foreground")}>{parts?.time ?? "--:--"}</span>
      )}
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={club.name} src={club.logoUrl} size="xs" accent />
          <span className="truncate text-[15px] font-medium text-foreground">{clubSideLabel(match, club.name)}</span>
          {status ? (
            <StatusBadge size="sm" tone={status.tone} icon={status.icon} className="ml-auto shrink-0">
              {status.label}
            </StatusBadge>
          ) : null}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="xs" />
          <span className="line-clamp-2 text-sm text-muted">
            {match.isHome === false ? "à " : ""}
            {opponent}
          </span>
        </span>
        {showVenue ? (
          <span className="flex min-w-0 items-center gap-1.5 pl-8 text-[13px] text-muted">
            <MapPin aria-hidden strokeWidth={1.5} className="size-3.5 shrink-0" />
            <span className="truncate">{displayName(match.venueLabel) || "Salle à confirmer"}</span>
          </span>
        ) : null}
        {reference ? <span className="truncate pl-8 text-[13px] text-subtle">{reference}</span> : null}
        {derogation ? (
          <span className="pl-8">
            <StatusBadge size="sm" tone={derogation.tone} icon={derogation.icon}>
              {derogation.label}
            </StatusBadge>
          </span>
        ) : null}
      </span>
      <span className="flex items-center gap-2 self-center">
        {played ? (
          <>
            <span className="type-numeric text-lg text-foreground">
              {ours}–{theirs}
            </span>
            {outcome ? <OutcomeBox outcome={outcome} /> : null}
          </>
        ) : (
          <ChevronRight aria-hidden strokeWidth={1.5} className="row-chevron size-4 text-subtle" />
        )}
      </span>
    </Link>
  );
}

export function AgendaColumn({
  label,
  matches,
  basePath,
  club,
  showVenue = false,
  icon,
}: {
  showVenue?: boolean;
  icon?: React.ReactNode;
  label: string;
  matches: MatchListItemDto[];
  basePath: string;
  club: MatchCardClub;
}) {
  const days: { key: string; label: string; items: MatchListItemDto[] }[] = [];
  for (const match of [...matches].sort((a, b) => (a.matchDatetime ?? "").localeCompare(b.matchDatetime ?? ""))) {
    const key = match.matchDatetime ? new Date(match.matchDatetime).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }) : "tbd";
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(match);
    else days.push({ key, label: dayLabel(match.matchDatetime), items: [match] });
  }
  return (
    <section className="surface-card overflow-hidden" aria-label={label}>
      <header className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <h4 className="flex min-w-0 items-center gap-2 text-[15px] font-medium text-foreground">
          <span aria-hidden className="inline-flex text-subtle [&_svg]:size-4">{icon ?? <MapPin strokeWidth={1.5} />}</span>
          <span className="truncate">{label}</span>
        </h4>
        <span className="type-numeric shrink-0 text-sm text-muted">
          {matches.length} match{matches.length > 1 ? "s" : ""}
        </span>
      </header>
      {days.map((day) => (
        <div key={day.key}>
          <p className="border-b border-border bg-surface-muted/60 px-4 py-1.5 text-[13px] text-muted sm:px-5">{day.label}</p>
          <ul className="stagger divide-y divide-border">
            {day.items.map((match) => (
              <li key={match.id}>
                <TimelineRow match={match} href={`${basePath}/${match.id}`} club={club} showVenue={showVenue} details />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Matchs à domicile, une colonne par gymnase (demande du club, 2026-09-28), le plus utilisé d'abord. */
export function HomeMatchesAgenda({ matches, basePath, club }: { matches: MatchListItemDto[]; /** Préfixe des liens vers la fiche match : `/c/{clubSlug}/matchs` ou `/public/{clubSlug}/matchs`. */ basePath: string; club: MatchCardClub }) {
  const columns = groupByVenue(matches);
  return (
    <div className={cn("grid grid-cols-1 items-start gap-4", columns.length >= 3 ? "lg:grid-cols-2 xl:grid-cols-3" : columns.length === 2 && "lg:grid-cols-2")}>
      {columns.map((column) => (
        <AgendaColumn key={column.key} label={column.label} matches={column.matches} basePath={basePath} club={club} />
      ))}
    </div>
  );
}
