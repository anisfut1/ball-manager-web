import type { EmarqueTrackingMatchDto, EmarqueTrackingState } from "@/lib/api/emarqueTracking";

/** Groupes de l'onglet Stats, dans l'ordre de ce qui demande une action. */
const GROUP_OF: Record<EmarqueTrackingState, "toCheck" | "waiting" | "missing" | "published"> = {
  needs_review: "toCheck",
  error: "toCheck",
  waiting: "waiting",
  processing: "waiting",
  not_available: "missing",
  published: "published",
};

/** Matchs par groupe, les plus récents d'abord. */
export function groupTracking(matches: readonly EmarqueTrackingMatchDto[]) {
  const groups = { toCheck: [] as EmarqueTrackingMatchDto[], waiting: [] as EmarqueTrackingMatchDto[], missing: [] as EmarqueTrackingMatchDto[], published: [] as EmarqueTrackingMatchDto[] };
  for (const match of [...matches].sort((a, b) => (b.matchDatetime ?? "").localeCompare(a.matchDatetime ?? ""))) groups[GROUP_OF[match.state]].push(match);
  return groups;
}

const format = (value: string | null, options: Intl.DateTimeFormatOptions) => (value ? new Date(value).toLocaleString("fr-FR", { timeZone: "Europe/Paris", ...options }) : null);
const formatMoment = (value: string | null) => format(value, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function matchTitle(m: EmarqueTrackingMatchDto): string {
  const team = m.teamName ?? "Équipe";
  const opponent = m.opponentName ?? "?";
  return m.isHome === false ? `${opponent} – ${team}` : `${team} – ${opponent}`;
}

/** « dim. 20 déc., 16:00 · 62 – 55 · Rencontre 1480 » */
export function matchMeta(m: EmarqueTrackingMatchDto): string {
  return [formatMoment(m.matchDatetime), m.scoreHome !== null && m.scoreAway !== null ? `${m.scoreHome} – ${m.scoreAway}` : null, m.numero ? `Rencontre ${m.numero}` : null].filter(Boolean).join(" · ");
}

/** Où en est la recherche de la feuille : visible seulement ici, pas sur la fiche du match. */
export function lastCheck(m: EmarqueTrackingMatchDto): string | null {
  if (!m.lastCheckAt) return null;
  return `Dernier essai ${formatMoment(m.lastCheckAt)}${m.lastCheckResult ? ` : ${m.lastCheckResult}` : ""}`;
}

/** « Lu le dim. 20 déc., 19:10 · Joueurs du club rattachés : 8/10 » */
export function readingInfo(m: EmarqueTrackingMatchDto): string | null {
  const parts = [m.importedAt ? `Lu le ${formatMoment(m.importedAt)}` : null, m.clubPlayersTotal > 0 ? `Joueurs du club rattachés : ${m.clubPlayersLinked}/${m.clubPlayersTotal}` : null];
  return parts.filter(Boolean).join(" · ") || null;
}

export function nextCheck(m: EmarqueTrackingMatchDto): string {
  if (m.sheetReceived) return "Feuille reçue, statistiques pas encore lues";
  if (m.state === "processing") return "Lecture en cours";
  return m.nextCheckAt ? `Prochain essai ${formatMoment(m.nextCheckAt)}` : "Essai au prochain passage";
}

/** Raisons à afficher sur un match à vérifier, jamais vide. */
export function reasons(m: EmarqueTrackingMatchDto): string[] {
  if (m.problems.length > 0) return m.problems;
  return [m.state === "error" ? "La feuille n'a pas pu être lue." : "La feuille n'a pas passé les contrôles."];
}

export function unlinkedPlayers(m: EmarqueTrackingMatchDto): string | null {
  const missing = m.clubPlayersTotal - m.clubPlayersLinked;
  return missing > 0 ? `${missing} joueur${missing > 1 ? "s" : ""} non rattaché${missing > 1 ? "s" : ""}` : null;
}
