import type { BadgeTone } from "@/components/ui/Badge";
import { matchTitle } from "@/features/team-life/labels";
import type { DerogationAction, DerogationMatchRefDto, DerogationRequestStatus, DerogationRequestSummaryDto } from "@/lib/api/derogationRequests";

/**
 * Libellés et regroupements des demandes de dérogation internes — PURS
 * (testés), toutes les dates lues dans le fuseau du CLUB (`timezone` fourni
 * par l'API), jamais le fuseau du navigateur.
 */

/** L'état dit qui doit agir : il se lit donc selon la personne. Couleur du club : on attend SA réponse (REGLES_UI.md §9). */
export function statusMeta(status: DerogationRequestStatus, manager: boolean): { label: string; tone: BadgeTone } {
  switch (status) {
    case "REQUESTED":
      return manager ? { label: "À traiter", tone: "accent" } : { label: "Envoyée", tone: "neutral" };
    case "IN_PROGRESS":
      return { label: "En cours", tone: "neutral" };
    case "NEEDS_CHANGE":
      return manager ? { label: "Chez le coach", tone: "neutral" } : { label: "À revoir", tone: "accent" };
    case "COMPLETED":
      return { label: "Traitée", tone: "success" };
    case "CANCELLED":
      return { label: "Annulée", tone: "neutral" };
  }
}

type Seen = Pick<DerogationRequestSummaryDto, "status" | "createdByMe">;

/** Un coordinateur qui coache aussi : sa propre demande à revoir l'attend comme n'importe quel coach. */
export const actsAsManager = (request: Seen, manager: boolean): boolean => manager && !(request.status === "NEEDS_CHANGE" && request.createdByMe);

/** On attend la réponse de cette personne. */
export const awaitsMe = (request: Seen, manager: boolean): boolean => request.status === (actsAsManager(request, manager) ? "REQUESTED" : "NEEDS_CHANGE");

export const ACTION_LABELS: Record<DerogationAction, string> = {
  TAKE_IN_CHARGE: "Je m'en occupe",
  REQUEST_CHANGE: "Ce n'est pas possible",
  COMPLETE: "Marquer comme traitée",
  CANCEL: "Annuler la demande",
};

export const ACTIVE_STATUSES: readonly DerogationRequestStatus[] = ["REQUESTED", "IN_PROGRESS", "NEEDS_CHANGE"];

export function isActive(status: DerogationRequestStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

function parts(iso: string, timezone: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(iso).toLocaleString("fr-FR", { timeZone: timezone, ...options });
}

/** « dimanche 11 octobre » */
export function formatDayLong(iso: string, timezone: string): string {
  return parts(iso, timezone, { weekday: "long", day: "numeric", month: "long" });
}

/** « Dimanche 11 octobre » */
export function formatDayLongCapitalized(iso: string, timezone: string): string {
  const s = formatDayLong(iso, timezone);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** « 15:00 » */
export function formatTime(iso: string, timezone: string): string {
  return parts(iso, timezone, { hour: "2-digit", minute: "2-digit" });
}

/** « Sam. 3 oct., 18:00 » */
export function formatShortDateTime(iso: string | null, timezone: string): string {
  if (!iso) return "Date à confirmer";
  const day = parts(iso, timezone, { weekday: "short", day: "numeric", month: "short" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${formatTime(iso, timezone)}`;
}

/** « il y a 5 min », « hier », « 3 oct. » — activité récente. */
export function formatRelative(iso: string, now: Date = new Date(), timezone = "Europe/Paris"): string {
  const diffMin = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return "à l'instant";
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `il y a ${diffH} h`;
  if (diffH < 48) return "hier";
  return parts(iso, timezone, { day: "numeric", month: "short" });
}

/** "YYYY-MM-DD" d'un instant dans le fuseau du club. */
export function localDateKey(instant: Date, timezone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
  return p; // en-CA → AAAA-MM-JJ
}

export interface WeekendDay {
  date: string;
  weekday: "SAM" | "DIM";
  day: string;
  month: string;
  label: string;
}

/**
 * Samedis et dimanches à venir (aujourd'hui exclu), dans le fuseau du club —
 * retour du club : « par défaut, je veux lui proposer surtout des samedis et
 * dimanches à venir ».
 */
export function upcomingWeekendDays(now: Date, timezone: string, weekends = 6): WeekendDay[] {
  const today = localDateKey(now, timezone);
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const out: WeekendDay[] = [];
  for (let offset = 1; out.length < weekends * 2 && offset < 7 * (weekends + 2); offset++) {
    const date = new Date(Date.UTC(y, m - 1, d + offset));
    const wd = date.getUTCDay();
    if (wd !== 6 && wd !== 0) continue;
    const key = date.toISOString().slice(0, 10);
    out.push({
      date: key,
      weekday: wd === 6 ? "SAM" : "DIM",
      day: String(date.getUTCDate()),
      month: date.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" }).replace(".", "").toUpperCase(),
      label: date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
    });
  }
  return out;
}

/** "YYYY-MM-DD" + "HH:MM" murale du club → ISO avec décalage (DST-safe via Intl). */
export function zonedIso(date: string, time: string, timezone: string): string {
  const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const get = (instant: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  };
  const offset = guess - get(guess);
  return new Date(guess + offset).toISOString();
}

/**
 * Archivée : demande terminée ou annulée, ou match passé (retour du club, 2026-10-08). Jamais supprimée sans action
 * explicite.
 */
export function isArchivedRequest(r: Pick<DerogationRequestSummaryDto, "status" | "originalScheduledAt" | "requestedStartAt">, now: Date): boolean {
  if (r.status === "COMPLETED" || r.status === "CANCELLED") return true;
  const times = [r.originalScheduledAt, r.requestedStartAt].filter((v): v is string => Boolean(v)).map((v) => Date.parse(v)).filter(Number.isFinite);
  return times.length > 0 && Math.max(...times) < now.getTime();
}

/** Libellé court de l'équipe du club pour une demande. */
export function teamLabel(match: { teamName: string | null; categoryLabel: string | null }): string {
  return match.teamName ?? match.categoryLabel ?? "Équipe";
}

/** « U15 M contre Union du Lac », « U15 M à Union du Lac » en déplacement. */
export const requestTitle = (match: Pick<DerogationMatchRefDto, "teamName" | "categoryLabel" | "opponentName" | "isHome">): string => matchTitle({ team: { name: teamLabel(match) }, opponent: match.opponentName, isHome: match.isHome });

/** « 4 janvier » */
export const formatDay = (iso: string, timezone: string): string => parts(iso, timezone, { day: "numeric", month: "long" });

/** « 9 janv., 16:30 » */
export function briefDateTime(iso: string | null, timezone: string): string {
  return iso ? `${parts(iso, timezone, { day: "numeric", month: "short" })}, ${formatTime(iso, timezone)}` : "Date à confirmer";
}
