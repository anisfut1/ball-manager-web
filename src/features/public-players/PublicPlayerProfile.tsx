import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarDays, ChevronRight, ClipboardList, Trophy } from "lucide-react";
import { SectionHeader } from "@/components/ui/PageHeader";
import { PhotoWithFallback } from "@/components/ui/PhotoWithFallback";
import { cn } from "@/components/ui/cn";
import { TimeMark } from "@/features/days/DayList";
import { MatchScore } from "@/features/matches/MatchScore";
import { outcomeWord, type MatchOutcome } from "@/features/matches/match-display";
import { roleTally } from "@/features/tables/role-labels";
import type { PublicPlayerMatchDto, PublicPlayerProfileDto } from "@/lib/api/publicMatches";
import { monogram } from "@/lib/ui/accent";
import { displayName } from "@/lib/ui/display-name";

/**
 * Fiche joueur PUBLIQUE (retour du club, 2026-10-08 : « nom, prénom, photo,
 * derniers matchs, équipes, nombre de tables effectuées et autres infos
 * publiques stylées, pense à l'UX »). Portrait puis cartes ; sur ordinateur, le
 * portrait reste à gauche (plan 38). Uniquement des valeurs réelles de l'API : un tiret
 * quand une donnée manque, jamais une valeur inventée.
 */
export function PublicPlayerProfile({ profile, clubName, matchBasePath }: { profile: PublicPlayerProfileDto; clubName: string; matchBasePath: string }) {
  const { player, season, recentMatches, tables, nextMatch, teams } = profile;
  const fullName = `${player.firstName} ${player.lastName}`;
  const playerTeams = teams.filter((t) => t.relation === "PLAYER").map((t) => t.name);
  const coachTeams = teams.filter((t) => t.relation === "COACH").map((t) => `coach ${t.name}`);
  const roles = [...(playerTeams.length > 0 ? playerTeams : player.categoryLabel ? [player.categoryLabel] : []), ...coachTeams].join(", ");
  const bestMatch = season.bestPointsMatchId ? recentMatches.find((m) => m.matchId === season.bestPointsMatchId) : undefined;

  return (
    <div className="flex flex-col gap-9 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      <header className="flex flex-col items-center text-center lg:sticky lg:top-24 lg:pt-4">
        <Portrait name={fullName} src={player.photoUrl} />
        <h1 className="mt-5 max-w-full">
          <span className="block text-lg text-muted">{player.firstName}</span>
          <span className="type-title text-reflow block text-foreground">{player.lastName}</span>
        </h1>
        <p className="text-reflow mt-2 text-[17px] leading-snug text-muted">{roles ? roles.charAt(0).toUpperCase() + roles.slice(1) : clubName}</p>
        {roles ? <p className="mt-0.5 text-sm text-muted">{clubName}</p> : null}
      </header>

      <div className="flex min-w-0 flex-col gap-9">
        <section aria-labelledby="saison-title" className="flex flex-col gap-3">
          <SectionHeader id="saison-title" title="Cette saison" action={season.matchesPlayed > 0 ? <span className="type-meta shrink-0">{seasonRecord(season.wins, season.losses)}</span> : null} />
          <div className="surface-card px-2 py-4 sm:px-3">
            <dl className="grid grid-cols-4 divide-x divide-border">
              <KeyFigure label="matchs" value={season.matchesPlayed} />
              <KeyFigure label="points" value={season.matchesWithStats > 0 ? season.totalPoints : null} />
              <KeyFigure label="par match" value={season.pointsPerMatch !== null ? season.pointsPerMatch.toLocaleString("fr-FR") : null} />
              <KeyFigure label="tables" value={tables.done} />
            </dl>
            {season.matchesWithStats > 0 ? (
              <p className="mx-2 mt-4 border-t border-border pt-3 text-sm text-muted">
                {count(season.threePointsMade, "tir")} à 3 points, {count(season.freeThrowsMade, "lancer")} franc{season.freeThrowsMade > 1 ? "s" : ""}, {formatMinutes(season.secondsPlayed)} de jeu
              </p>
            ) : null}
          </div>
          {season.bestPoints !== null && season.bestPoints > 0 ? (
            <Link href={`${matchBasePath}/${season.bestPointsMatchId}?tab=statistiques`} data-interactive="true" className="surface-card row-link flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <Trophy aria-hidden strokeWidth={1.6} className="size-5 shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-foreground">Meilleur match : {count(season.bestPoints, "point")}</span>
                {bestMatch ? <span className="text-reflow block text-[13px] text-muted">{against(bestMatch)}</span> : null}
              </span>
              <Chevron />
            </Link>
          ) : null}
        </section>

        {nextMatch ? (
          <section aria-labelledby="prochain-title" className="flex flex-col gap-3">
            <SectionHeader id="prochain-title" title="Prochain match" />
            <Link href={`${matchBasePath}/${nextMatch.matchId}`} data-interactive="true" className="surface-card row-link flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <TimeMark start={formatTime(nextMatch.matchDatetime) ?? "–"} />
              <span className="min-w-0 flex-1">
                <span className="text-reflow block text-[15px] font-semibold text-foreground">
                  {[nextMatch.teamName, nextMatch.opponentName ? against(nextMatch) : "adversaire à confirmer"].filter(Boolean).join(nextMatch.opponentName ? " " : ", ")}
                </span>
                <span className="block text-sm text-foreground">{formatLongDate(nextMatch.matchDatetime) ?? "Date à fixer"}</span>
                <span className="block text-[13px] text-muted">{nextMatch.isHome ? "À domicile" : "À l'extérieur"}</span>
              </span>
              <Chevron />
            </Link>
          </section>
        ) : null}

        <section aria-labelledby="matchs-title" className="flex flex-col gap-3">
          <SectionHeader id="matchs-title" title="Derniers matchs" />
          {recentMatches.length === 0 ? (
            <p className="surface-card type-meta p-5">Aucun match publié cette saison pour l&apos;instant</p>
          ) : (
            <ul className="surface-card divide-y divide-border px-4 sm:px-5">
              {recentMatches.map((m) => (
                <li key={m.matchId}>
                  <RecentMatchRow match={m} href={`${matchBasePath}/${m.matchId}?tab=statistiques`} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="tables-title" className="flex flex-col gap-3">
          <SectionHeader id="tables-title" title="Tables de marque" />
          <ul className="surface-card divide-y divide-border px-4 sm:px-5">
            <TableLine icon={<ClipboardList />} title={tables.done > 0 ? `${count(tables.done, "table")} tenue${tables.done > 1 ? "s" : ""}` : "Aucune table tenue cette saison"} detail={roleTally(tables.byRole)} />
            {tables.upcoming > 0 ? <TableLine icon={<CalendarDays />} title={`${tables.upcoming} à venir`} /> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Portrait({ name, src }: { name: string; src: string | null }) {
  const box = "size-32 shrink-0 rounded-full lg:size-40";
  return (
    <PhotoWithFallback
      src={src}
      alt={`Photo de ${name}`}
      className={cn(box, "object-cover")}
      fallback={
        <span aria-hidden className={cn(box, "flex items-center justify-center bg-surface-raised text-4xl font-semibold tracking-[-0.03em] text-foreground")}>
          {monogram(name)}
        </span>
      }
    />
  );
}

const Chevron = () => <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />;

function KeyFigure({ label, value }: { label: string; value: ReactNode | null }) {
  return (
    <div className="flex min-w-0 flex-col-reverse items-center gap-1 px-1 text-center">
      <dt className="text-[13px] leading-tight text-muted">{label}</dt>
      <dd className="type-numeric text-[1.75rem] leading-none text-foreground sm:text-[2rem]">{value ?? "–"}</dd>
    </div>
  );
}

function TableLine({ icon, title, detail }: { icon: ReactNode; title: string; detail?: string }) {
  return (
    <li className="flex items-center gap-3 py-3.5">
      <span aria-hidden className="inline-flex text-muted [&_svg]:size-5 [&_svg]:stroke-[1.6]">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-foreground">{title}</span>
        {detail ? <span className="text-reflow block text-[13px] text-muted">{detail}</span> : null}
      </span>
    </li>
  );
}

const OUTCOME: Record<NonNullable<PublicPlayerMatchDto["result"]>, MatchOutcome> = { WIN: "win", LOSS: "loss", DRAW: "draw" };

function RecentMatchRow({ match, href }: { match: PublicPlayerMatchDto; href: string }) {
  const word = match.result ? outcomeWord(OUTCOME[match.result]) : null;
  const detail = [word, match.teamName, match.jerseyNumber ? `n° ${match.jerseyNumber}` : null, match.isCaptain ? "capitaine" : null].filter(Boolean).join(", ");
  return (
    <Link href={href} className="row-link flex min-h-16 items-center gap-3 py-3">
      <span className="w-14 shrink-0 text-[13px] text-muted">{formatShortDate(match.matchDatetime) ?? "–"}</span>
      <span className="min-w-0 flex-1">
        <span className="text-reflow block text-[15px] font-semibold text-foreground">{against(match)}</span>
        <span className="text-reflow block text-[13px] text-muted">
          <MatchScore home={match.scoreHome} away={match.scoreAway} />
          {match.scoreHome !== null && match.scoreAway !== null && detail ? ", " : ""}
          {detail}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-[13px] text-muted">
          <span className="type-numeric text-xl leading-none text-foreground">{match.points ?? "–"}</span> pts
        </span>
        {match.secondsPlayed !== null ? <span className="text-[13px] text-muted">{formatMinutes(match.secondsPlayed)}</span> : null}
      </span>
      <Chevron />
    </Link>
  );
}

/** « contre Étoile du Port », ou « à Étoile du Port » en déplacement. */
function against(match: { isHome: boolean | null; opponentName: string | null }): string {
  return `${match.isHome === false ? "à" : "contre"} ${displayName(match.opponentName) || "adversaire à confirmer"}`;
}

function count(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? "s" : ""}`;
}

function seasonRecord(wins: number, losses: number): string {
  return `${count(wins, "victoire")}, ${count(losses, "défaite")}`;
}

/** « 18 min », puis « 2 h 05 ». */
export function formatMinutes(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

function formatDate(iso: string | null, options: Intl.DateTimeFormatOptions): string | null {
  return iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", ...options }) : null;
}
const formatShortDate = (iso: string | null) => formatDate(iso, { day: "numeric", month: "short" });
const formatTime = (iso: string | null) => formatDate(iso, { hour: "2-digit", minute: "2-digit" });
function formatLongDate(iso: string | null): string | null {
  const day = formatDate(iso, { weekday: "long", day: "numeric", month: "long" });
  return day ? day.charAt(0).toUpperCase() + day.slice(1) : null;
}
