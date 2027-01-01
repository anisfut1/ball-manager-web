import type { MatchListItemDto } from "@/lib/api/matches";
import { defaultWeekend, matchWeekendKey } from "@/features/matches/match-filters";
import { hasResult, matchOutcome } from "@/features/matches/match-display";

const CALLED_OFF: readonly MatchListItemDto["status"][] = ["postponed", "cancelled", "forfeit"];
/** Reporté, annulé ou forfait : jamais « prochain match », jamais compté parmi ceux qui se jouent. */
export const isCalledOff = (match: Pick<MatchListItemDto, "status">): boolean => CALLED_OFF.includes(match.status);

const time = (match: MatchListItemDto) => Date.parse(match.matchDatetime!);
const plural = (n: number) => `${n} match${n > 1 ? "s" : ""}`;
const isWeekendDay = (match: MatchListItemDto) => ["Sat", "Sun"].includes(new Date(match.matchDatetime!).toLocaleDateString("en-US", { timeZone: "Europe/Paris", weekday: "short" }));

/** Au plus `max` matchs de la semaine : si elle est longue, les jours déjà passés laissent leur place. */
export function weekPreview(week: readonly MatchListItemDto[], now: Date, max: number): MatchListItemDto[] {
  const key = (date: Date) => date.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const today = week.findIndex((m) => key(new Date(m.matchDatetime!)) >= key(now));
  const start = Math.max(0, Math.min(today === -1 ? week.length : today, week.length - max));
  return week.slice(start, start + max);
}

/** Ce que l'accueil dit des matchs de la saison, à un instant donné. */
export function dashboardMatches(matches: readonly MatchListItemDto[], now: Date) {
  const dated = matches.filter((m) => m.matchDatetime !== null);
  const upcoming = dated.filter((m) => time(m) >= now.getTime() && !isCalledOff(m)).sort((a, b) => time(a) - time(b));
  const results = dated.filter((m) => time(m) < now.getTime() && hasResult(m)).sort((a, b) => time(b) - time(a));
  const week = dated.filter((m) => matchWeekendKey(m.matchDatetime!) === defaultWeekend(now)).sort((a, b) => time(a) - time(b));
  // Un match en semaine compte avec le week-end qui suit : on ne dit « week-end » que si c'est vrai.
  const weekName = week.every(isWeekendDay) ? "ce week-end" : "cette semaine";
  const played = week.filter((m) => !isCalledOff(m));
  const home = played.filter((m) => m.isHome === true).length;
  const sentence = [
    played.length ? `${plural(played.length)} ${weekName}, dont ${home || "aucun"} à domicile` : `Aucun match ${weekName}`,
    upcoming.length ? `${upcoming.length} d'ici la fin de saison` : null,
  ]
    .filter(Boolean)
    .join(". ");
  return { next: upcoming[0] ?? null, results, week, weekName, sentence, wins: results.filter((m) => matchOutcome(m) === "win").length };
}
