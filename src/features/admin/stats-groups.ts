import type { EmarqueTrackingMatchDto, EmarqueTrackingState } from "@/lib/api/emarqueTracking";
import type { IssueDto } from "@/lib/api/issues";
import { against } from "@/lib/ui/against";

/** Groupes de la page Feuilles, dans l'ordre de ce qui demande une action. */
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
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function matchTitle(m: EmarqueTrackingMatchDto): string {
  return `${m.teamName ?? "Équipe inconnue"} ${against(m.isHome, m.opponentName)}`;
}

/** « Dimanche 20 décembre, 16:00, rencontre 1480 » */
export function matchMeta(m: EmarqueTrackingMatchDto): string {
  const day = format(m.matchDatetime, { weekday: "long", day: "numeric", month: "long" });
  return capitalize([day, format(m.matchDatetime, { hour: "2-digit", minute: "2-digit" }), m.numero ? `rencontre ${m.numero}` : null].filter(Boolean).join(", "));
}

/** Où en est la recherche de la feuille : visible seulement ici, pas sur la fiche du match. */
export function lastCheck(m: EmarqueTrackingMatchDto): string | null {
  if (!m.lastCheckAt) return null;
  return `Dernier essai ${formatMoment(m.lastCheckAt)}${m.lastCheckResult ? ` : ${m.lastCheckResult}` : ""}`;
}

/** « Lue le dim. 20 déc., 19:10, joueurs du club rattachés : 8 sur 10 » */
export function readingInfo(m: EmarqueTrackingMatchDto): string | null {
  const parts = [m.importedAt ? `lue le ${formatMoment(m.importedAt)}` : null, m.clubPlayersTotal > 0 ? `joueurs du club rattachés : ${m.clubPlayersLinked} sur ${m.clubPlayersTotal}` : null];
  return capitalize(parts.filter(Boolean).join(", ")) || null;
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

export interface SheetToCheck {
  matchId: string;
  title: string;
  meta: string;
  score: { home: number; away: number } | null;
  /** Ce qui bloque, jamais vide. */
  reasons: string[];
  /** Le reste des contrôles : à savoir, sans bloquer. */
  remarks: string[];
  /** Lue mais refusée par les contrôles : le club peut la publier. Illisible : seulement la relancer. */
  publishable: boolean;
  coaches: IssueDto["relatedMatches"][number]["coaches"];
  notes: string[];
}

/** Le suivi de la saison et les anomalies disent chacun une moitié : une seule ligne par match, la plus récente d'abord. */
export function sheetsToCheck(tracking: readonly EmarqueTrackingMatchDto[], issues: readonly IssueDto[]): SheetToCheck[] {
  const byMatch = new Map(issues.flatMap((issue) => (issue.matchId ? [[issue.matchId, issue] as const] : [])));
  const fromIssue = (issue: IssueDto) => {
    const blocking = issue.qualityWarnings.filter((warning) => warning.severity === "error");
    return {
      reasons: blocking.map((warning) => warning.message),
      remarks: issue.qualityWarnings.filter((warning) => warning.severity !== "error").map((warning) => warning.message),
      publishable: issue.type === "emarque_needs_review",
      coaches: issue.relatedMatches[0]?.coaches ?? [],
    };
  };
  const tracked = groupTracking(tracking).toCheck.map((match): SheetToCheck => {
    const issue = byMatch.get(match.matchId);
    byMatch.delete(match.matchId);
    const known = issue ? fromIssue(issue) : null;
    return {
      matchId: match.matchId,
      title: matchTitle(match),
      meta: matchMeta(match),
      score: match.scoreHome !== null && match.scoreAway !== null ? { home: match.scoreHome, away: match.scoreAway } : null,
      reasons: known?.reasons.length ? known.reasons : reasons(match),
      remarks: known?.remarks ?? [],
      publishable: match.state === "needs_review",
      coaches: known?.coaches ?? [],
      notes: [lastCheck(match), readingInfo(match)].filter((note): note is string => note !== null),
    };
  });
  const others = [...byMatch].map(([matchId, issue]): SheetToCheck => {
    const known = fromIssue(issue);
    return { matchId, title: issue.title, meta: issue.context, score: null, ...known, reasons: known.reasons.length ? known.reasons : [known.publishable ? "La feuille n'a pas passé les contrôles." : "La feuille n'a pas pu être lue."], notes: [] };
  });
  return [...tracked, ...others];
}
