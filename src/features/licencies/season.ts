import { currentSeasonStart } from "@/lib/season";
import type { LicencieMatchDto } from "@/lib/api/licencies";

const average = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const inSeason = (match: Pick<LicencieMatchDto, "matchDatetime">, now: Date) => match.matchDatetime !== null && new Date(match.matchDatetime) >= currentSeasonStart(now);

/** Matchs joués cette saison : l'API renvoie aussi les saisons passées et les matchs annulés. */
export const seasonMatches = (matches: readonly LicencieMatchDto[], now: Date = new Date()): LicencieMatchDto[] => matches.filter((m) => m.status === "played" && inSeason(m, now));

/** « 19 déc. », avec l'année hors de la saison en cours (REGLES_UI.md §8). */
export function matchDay(match: Pick<LicencieMatchDto, "matchDatetime">, now: Date = new Date()): string {
  if (!match.matchDatetime) return "À fixer";
  return new Date(match.matchDatetime).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", ...(inSeason(match, now) ? {} : { year: "numeric" }) });
}

/** Les trois chiffres de la fiche. Moyenne et meilleur : seulement les matchs dont la feuille donne les points. */
export function seasonFigures(matches: readonly LicencieMatchDto[], now: Date = new Date()): { label: string; value: string }[] {
  const played = seasonMatches(matches, now);
  const points = played.flatMap((m) => m.stats?.points ?? []);
  return [
    { label: played.length > 1 ? "matchs" : "match", value: String(played.length) },
    { label: "points par match", value: points.length ? average.format(points.reduce((a, b) => a + b, 0) / points.length) : "–" },
    { label: "meilleur", value: points.length ? String(Math.max(...points)) : "–" },
  ];
}
