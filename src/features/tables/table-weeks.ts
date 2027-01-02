import type { TableAssignmentRole, TableAssignmentSlotDto, TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { addDaysToDateString, formatWeekendLabel, saturdayOfWeek } from "@/lib/timezone";
import { TABLE_ROLES } from "./role-labels";

/** Semaines lues d'un coup : celle qu'on regarde, et les suivantes pour le sélecteur. */
export const WEEKS_SHOWN = 6;
const CALLED_OFF_LABELS: Record<string, string> = { cancelled: "Annulé", postponed: "Reporté", forfeit: "Forfait" };

/** « Annulé », « Reporté », « Forfait » ; `null` pour un match qui se joue. */
export const calledOffLabel = (match: TableAssignmentsForMatchDto): string | null => CALLED_OFF_LABELS[match.match.status] ?? null;

export function slotOf(match: TableAssignmentsForMatchDto, role: TableAssignmentRole): TableAssignmentSlotDto | null {
  const { scorer, timekeeper, clubDelegate, referee } = match.assignments;
  return { SCORER: scorer, TIMEKEEPER: timekeeper, CLUB_DELEGATE: clubDelegate, REFEREE: referee }[role];
}

/** Postes à tenir : aucun si le match ne se joue pas, pas d'arbitre s'il est désigné par la FFBB. */
function requiredRoles(match: TableAssignmentsForMatchDto): TableAssignmentRole[] {
  return calledOffLabel(match) ? [] : TABLE_ROLES.filter((role) => role !== "REFEREE" || !match.refereeNotNeeded);
}

/** Personnes prises ailleurs au même moment ; aucune si le match ne se joue pas. */
export const conflictSlots = (match: TableAssignmentsForMatchDto): TableAssignmentSlotDto[] => (calledOffLabel(match) ? [] : TABLE_ROLES.flatMap((role) => slotOf(match, role) ?? []).filter((slot) => slot.hasConflict));

export const missingRoles = (match: TableAssignmentsForMatchDto): TableAssignmentRole[] => requiredRoles(match).filter((role) => !slotOf(match, role));

export interface TablesSummary {
  matchCount: number;
  totalSlots: number;
  assignedSlots: number;
  toAssign: number;
  conflictSlots: number;
}

export function summarizeTables(matches: readonly TableAssignmentsForMatchDto[]): TablesSummary {
  const totalSlots = matches.reduce((n, m) => n + requiredRoles(m).length, 0);
  const toAssign = matches.reduce((n, m) => n + missingRoles(m).length, 0);
  return { matchCount: matches.length, totalSlots, assignedSlots: totalSlots - toAssign, toAssign, conflictSlots: matches.reduce((n, m) => n + conflictSlots(m).length, 0) };
}

export type TablesFilter = "all" | "missing" | "conflicts";

export function matchesTablesFilter(match: TableAssignmentsForMatchDto, filter: TablesFilter): boolean {
  if (filter === "missing") return missingRoles(match).length > 0;
  if (filter === "conflicts") return conflictSlots(match).length > 0;
  return true;
}

export interface TablesWeek {
  /** Samedi de la semaine (lundi → dimanche), clé stable. */
  saturday: string;
  title: string;
  days: { label: string; matches: TableAssignmentsForMatchDto[] }[];
  matches: TableAssignmentsForMatchDto[];
}

/** Matchs rangés par semaine puis par jour, dans l'ordre reçu ; une semaine sans match à domicile n'apparaît pas. */
export function tablesWeeks(matches: readonly TableAssignmentsForMatchDto[], timezone: string): TablesWeek[] {
  const weeks = new Map<string, TablesWeek>();
  for (const match of matches) {
    const iso = match.match.matchDatetime;
    if (!iso) continue;
    const saturday = saturdayOfWeek(iso, timezone);
    let week = weeks.get(saturday);
    if (!week) weeks.set(saturday, (week = { saturday, title: formatWeekendLabel(saturday), days: [], matches: [] }));
    const day = new Date(iso).toLocaleDateString("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" });
    const label = day.charAt(0).toUpperCase() + day.slice(1);
    let group = week.days.find((d) => d.label === label);
    if (!group) week.days.push((group = { label, matches: [] }));
    group.matches.push(match);
    week.matches.push(match);
  }
  return [...weeks.values()];
}

/** Semaine demandée par l'adresse (`?weekend=`, toute date convient) ; `null` si elle est absente ou illisible. */
export function weekFromParam(value: unknown, timezone: string): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? saturdayOfWeek(`${value}T12:00:00Z`, timezone) : null;
}

/** Première des semaines à lire : celle en cours tant que la semaine demandée en fait partie, sinon la demandée. */
export function windowStart(asked: string | null, currentSaturday: string): string {
  return asked && (asked < currentSaturday || asked >= addDaysToDateString(currentSaturday, 7 * WEEKS_SHOWN)) ? asked : currentSaturday;
}
