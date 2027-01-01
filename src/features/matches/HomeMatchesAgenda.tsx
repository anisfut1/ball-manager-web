import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { TeamLogo } from "@/components/ui/Logo";
import type { MatchListItemDto } from "@/lib/api/matches";
import { displayName } from "@/lib/ui/display-name";
import { OutcomeBox, type MatchCardClub } from "./MatchCard";
import { MatchScore } from "./MatchScore";
import { clubSideLabel, derogationBadge, matchDateParts, matchOutcome, matchReference, matchStatusBadge, outcomeWord } from "./match-display";
import { groupByVenue } from "./venue-groups";

function dayLabel(iso: string | null): string {
  if (!iso) return "Date à confirmer";
  const label = new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Une ligne de match, sur toute la largeur de sa carte (plan 38 : jamais de moitié vide). Étroite : l'heure, l'affiche,
 * puis la salle et la compétition dessous. Large : une colonne chacune. C'est la largeur de la CARTE qui décide
 * (`@container`), pas celle de l'écran : le tableau de bord garde la forme étroite. `details` (page Matchs) ajoute le
 * numéro, la journée, la compétition, et surtout le report ou l'annulation : une heure maintenue pour un match annulé
 * ferait déplacer une famille pour rien.
 */
export function TimelineRow({ match, href, club, showVenue = false, lead = "time", details = false }: { match: MatchListItemDto; href: string; club: MatchCardClub; /** Aussi dans la forme étroite : utile à l'extérieur, déjà dans le titre à domicile. */ showVenue?: boolean; lead?: "time" | "date"; details?: boolean }) {
  const parts = matchDateParts(match.matchDatetime);
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const outcome = matchOutcome(match);
  const opponent = displayName(match.opponentName) || "Adversaire à confirmer";
  const status = details ? matchStatusBadge(match.status) : null;
  const derogation = details && club.showDerogation ? derogationBadge(match.derogationStatus) : null;
  const calledOff = details && (match.status === "postponed" || match.status === "cancelled");
  const reference = details ? matchReference(match) : "";
  const wide = details || showVenue;
  return (
    <Link
      href={href}
      data-press
      aria-label={`${clubSideLabel(match, club.name)} contre ${opponent}${parts ? `${lead === "date" ? `, ${dayLabel(match.matchDatetime).toLowerCase()}` : ""} à ${parts.time}` : ""}${played ? `, ${outcomeWord(outcome) ?? "score"} ${match.scoreHome} à ${match.scoreAway}` : ""}${status ? `, ${status.label.toLowerCase()}` : ""}${derogation ? `, ${derogation.label.toLowerCase()}` : ""}`}
      className={cn(
        "row-link group grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:px-5",
        wide && "@4xl:grid-cols-[64px_minmax(0,1.25fr)_minmax(0,1.9fr)_9.5rem] @4xl:gap-x-6 @4xl:px-6",
      )}
    >
      {lead === "date" ? (
        <span className="flex flex-col leading-none">
          <span className="type-numeric text-xl text-foreground">{parts?.day ?? "--"}</span>
          <span className="mt-1 text-[13px] text-muted">{parts?.month ?? ""}</span>
        </span>
      ) : (
        <span className={cn("type-numeric text-xl leading-none", calledOff ? "text-subtle line-through" : "text-foreground")}>{parts?.time ?? "--:--"}</span>
      )}
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={club.name} src={club.logoUrl} size="xs" accent />
          <span className={cn("truncate text-[15px] font-semibold", calledOff ? "text-subtle line-through" : "text-foreground")}>{clubSideLabel(match, club.name)}</span>
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo name={match.opponentName ?? "?"} src={match.opponentLogoUrl} size="xs" />
          <span className="line-clamp-2 text-[15px] text-foreground">
            {match.isHome === false ? "à " : ""}
            {opponent}
          </span>
        </span>
      </span>
      {wide ? (
        <span className="col-span-2 col-start-2 row-start-2 mt-1 flex min-w-0 flex-col gap-1 @4xl:col-span-1 @4xl:col-start-3 @4xl:row-start-1 @4xl:mt-0 @4xl:grid @4xl:grid-cols-2 @4xl:items-center @4xl:gap-x-6">
          <span className={cn("min-w-0 items-center gap-1.5 pl-8 text-[13px] text-muted @4xl:flex @4xl:pl-0 @4xl:text-sm", showVenue ? "flex" : "hidden")}>
            <MapPin aria-hidden strokeWidth={1.8} className="size-3.5 shrink-0" />
            <span className="truncate @4xl:line-clamp-2 @4xl:whitespace-normal">{displayName(match.venueLabel) || "Salle à confirmer"}</span>
          </span>
          {reference ? <span className="truncate pl-8 text-[13px] text-subtle @4xl:line-clamp-2 @4xl:whitespace-normal @4xl:pl-0 @4xl:text-sm">{reference}</span> : null}
          {derogation ? (
            <span className="pl-8 @4xl:col-span-2 @4xl:pl-0">
              <StatusBadge size="sm" tone={derogation.tone} icon={derogation.icon}>
                {derogation.label}
              </StatusBadge>
            </span>
          ) : null}
        </span>
      ) : null}
      {status ? (
        <span className={cn("col-start-2 row-start-3 mt-1.5 pl-8 @4xl:pl-0", played ? "@4xl:col-start-3 @4xl:row-start-2" : "@4xl:col-start-4 @4xl:row-start-1 @4xl:mt-0")}>
          <StatusBadge size="sm" tone={status.tone} icon={status.icon}>
            {status.label}
          </StatusBadge>
        </span>
      ) : null}
      <span className={cn("col-start-3 row-start-1 flex items-center justify-end gap-2.5", wide && "@4xl:col-start-4")}>
        {played ? (
          <>
            <MatchScore home={match.scoreHome} away={match.scoreAway} className="text-lg" />
            {outcome ? <OutcomeBox outcome={outcome} /> : null}
          </>
        ) : null}
        <ChevronRight aria-hidden strokeWidth={1.8} className="row-chevron size-4 text-subtle" />
      </span>
    </Link>
  );
}

const count = (n: number) => `${n} match${n > 1 ? "s" : ""}`;

/** Matchs d'un même lieu : le nom, le jour, puis une carte par jour. `showCount` faux : le nombre est déjà dit plus haut. */
export function AgendaGroup({ label, side, matches, basePath, club, showVenue = false, showCount = true }: { label: string; /** « Domicile », devant le nombre. */ side?: string; matches: MatchListItemDto[]; basePath: string; club: MatchCardClub; showVenue?: boolean; showCount?: boolean }) {
  const days: { key: string; label: string; items: MatchListItemDto[] }[] = [];
  for (const match of [...matches].sort((a, b) => (a.matchDatetime ?? "").localeCompare(b.matchDatetime ?? ""))) {
    const key = match.matchDatetime ? new Date(match.matchDatetime).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }) : "tbd";
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(match);
    else days.push({ key, label: dayLabel(match.matchDatetime), items: [match] });
  }
  return (
    <section className="flex flex-col gap-2.5" aria-label={label}>
      <header className="flex items-baseline justify-between gap-4 px-1">
        <h3 className="type-section min-w-0 text-foreground">{label}</h3>
        <span className="type-numeric shrink-0 text-sm text-muted">{[side, showCount ? count(matches.length) : null].filter(Boolean).join(", ")}</span>
      </header>
      {days.map((day) => (
        <div key={day.key} className="flex flex-col gap-2">
          <p className="px-1 pt-1 text-[15px] font-semibold text-muted">{day.label}</p>
          <ul className="surface-card stagger @container divide-y divide-border overflow-hidden">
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

/** Matchs à domicile, un groupe par gymnase (demande du club, 2026-09-28), le plus utilisé d'abord. */
export function HomeMatchesAgenda({ matches, basePath, club, showCount }: { matches: MatchListItemDto[]; /** Préfixe des liens vers la fiche match : `/c/{clubSlug}/matchs` ou `/public/{clubSlug}/matchs`. */ basePath: string; club: MatchCardClub; showCount?: boolean }) {
  return groupByVenue(matches).map((venue) => <AgendaGroup key={venue.key} label={venue.label} side="Domicile" matches={venue.matches} basePath={basePath} club={club} showCount={showCount} />);
}
