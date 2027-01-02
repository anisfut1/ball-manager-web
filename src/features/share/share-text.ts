import { MATCH_STATUS_LABELS } from "@/features/matches/detail/labels";
import type { ResultGroup } from "@/features/results/result-groups";
import type { MatchDetailsDto } from "@/lib/api/matches";
import { hasResult, matchOutcome, type MatchOutcome } from "@/features/matches/match-display";
import { displayName } from "@/lib/ui/display-name";

/**
 * Textes d'un lien partagé (WhatsApp, Messages, Facebook) et de l'onglet.
 * JAMAIS un nom de personne : ces textes et images sortent du site et y
 * restent. Seuls les champs listés dans `ShareableMatch` sont lisibles ici.
 */
export type ShareableMatch = Pick<MatchDetailsDto, "id" | "matchDatetime" | "isHome" | "teamName" | "competitionName" | "categoryLabel" | "opponentName" | "opponentLogoUrl" | "venueLabel" | "scoreHome" | "scoreAway" | "status">;

export interface ShareSide {
  name: string;
  logoUrl: string | null;
  /** Notre club : sans logo, la marque Ball Manager ; un adversaire garde ses initiales. */
  isClub: boolean;
}

export interface MatchShare {
  home: ShareSide;
  away: ShareSide;
  /** « U13 (F) · Départementale » */
  context: string;
  /** `null` : pas joué, ou score trompeur (reporté, annulé, forfait). */
  score: { home: number; away: number } | null;
  /** À la place du score : heure du match, ou « Reporté »… */
  center: string;
  /** « Samedi 9 janvier » */
  day: string;
  /** « Gymnase municipal » */
  venue: string | null;
  /** « À domicile », « À l'extérieur » ; `null` si on ne le sait pas, ou une fois le match joué. */
  place: string | null;
  title: string;
  description: string;
}

const PARIS = "Europe/Paris";
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Match qui ne s'est pas joué normalement : son score (0 – 0, 20 – 0) tromperait, on écrit le mot. */
const CALLED_OFF: ReadonlySet<ShareableMatch["status"]> = new Set(["postponed", "cancelled", "forfeit"]);

export function matchShare(match: ShareableMatch, club: { name: string; logoUrl: string | null }): MatchShare {
  const ours: ShareSide = { name: club.name, logoUrl: club.logoUrl, isClub: true };
  const theirs: ShareSide = { name: displayName(match.opponentName) || "Adversaire à confirmer", logoUrl: match.opponentLogoUrl, isClub: false };
  const [home, away] = match.isHome === false ? [theirs, ours] : [ours, theirs];
  const team = match.teamName ?? match.categoryLabel;
  const at = match.matchDatetime ? new Date(match.matchDatetime) : null;
  const day = at ? at.toLocaleDateString("fr-FR", { timeZone: PARIS, weekday: "long", day: "numeric", month: "long" }) : "date à confirmer";
  const time = at?.toLocaleTimeString("fr-FR", { timeZone: PARIS, hour: "2-digit", minute: "2-digit" }) ?? null;
  const venue = displayName(match.venueLabel) || null;
  const word = CALLED_OFF.has(match.status) ? (MATCH_STATUS_LABELS[match.status] ?? null) : null;
  const score = !word && match.scoreHome !== null && match.scoreAway !== null && hasResult(match) ? { home: match.scoreHome, away: match.scoreAway } : null;
  const context = [team, match.competitionName].filter(Boolean).join(", ");

  if (score) {
    const center = `${score.home} – ${score.away}`;
    return { home, away, context, score, center, day: capitalize(day), venue, place: null, title: `${home.name} ${center} ${away.name}`, description: capitalize([team, day].filter(Boolean).join(", ")) };
  }
  return {
    home,
    away,
    context,
    score,
    center: word ?? time ?? "À venir",
    day: capitalize(day),
    venue,
    place: match.isHome === null ? null : match.isHome ? "À domicile" : "À l'extérieur",
    title: `${team ? `${team} : ` : ""}${home.name} – ${away.name}${word ? ` (${word.toLowerCase()})` : ""}`,
    description: capitalize([word, time ? `${day} à ${time}` : day, venue].filter(Boolean).join(", ")),
  };
}

/** « U13 (F) » : le libellé d'un groupe reprend parfois le nom du club, déjà écrit à côté. */
export function groupTeamName(group: Pick<ResultGroup, "label">, clubName: string): string {
  const prefix = `${clubName}, `;
  return group.label.startsWith(prefix) ? group.label.slice(prefix.length) : group.label;
}

interface Count {
  count: number;
  word: string;
}

/** Bilan accordé ; vide tant qu'aucun match n'est joué. */
function recordCounts({ won, lost, draw }: ResultGroup["record"]): Count[] {
  if (won + lost + draw === 0) return [];
  const of = (count: number, word: string): Count => ({ count, word: `${word}${count > 1 ? "s" : ""}` });
  return [of(won, "victoire"), of(lost, "défaite"), ...(draw > 0 ? [of(draw, "nul")] : [])];
}

/** « 8 victoires, 2 défaites » */
export const recordText = (record: ResultGroup["record"]): string => recordCounts(record).map(({ count, word }) => `${count} ${word}`).join(", ");

export interface TeamShare {
  name: string;
  record: Count[];
  /** Cinq derniers résultats, du plus ancien au plus récent (comme `FormStrip`). */
  form: MatchOutcome[];
}

export function teamShare(group: Pick<ResultGroup, "label" | "record" | "results">, clubName: string): TeamShare {
  const form = group.results.slice(0, 5).reverse().map(matchOutcome).filter((outcome) => outcome !== null);
  return { name: groupTeamName(group, clubName), record: recordCounts(group.record), form };
}
