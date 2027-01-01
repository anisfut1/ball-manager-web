/** Semaines du lundi au dimanche, désignées par leur lundi (`AAAA-MM-JJ`). */

const DAY_MS = 86_400_000;

function toUtc(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function shiftWeek(week: string, weeks: number): string {
  return new Date(toUtc(week) + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

/** Lundi de la semaine d'une date (`AAAA-MM-JJ`) ; une date impossible reste telle quelle. */
export function mondayOf(key: string): string {
  const time = toUtc(key);
  if (Number.isNaN(time)) return key;
  return new Date(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY_MS).toISOString().slice(0, 10);
}

/** Semaine demandée par l'adresse (`?semaine=`), ramenée à son lundi ; `null` si ce n'est pas une vraie date. */
export function weekFromParam(value: string | string[] | null | undefined): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = toUtc(value);
  return new Date(time).toISOString().slice(0, 10) === value ? mondayOf(value) : null;
}

const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

/** « du 30 nov. au 6 déc. » */
export function weekRangeLabel(week: string): string {
  const start = new Date(toUtc(week));
  const end = new Date(toUtc(week) + 6 * DAY_MS);
  return `du ${dayMonth.format(start)} au ${dayMonth.format(end)}`;
}

const longDayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** « 4 au 10 janvier », « 28 décembre au 3 janvier » : titre d'une semaine. */
export function weekTitle(week: string): string {
  const start = new Date(toUtc(week));
  const end = new Date(toUtc(week) + 6 * DAY_MS);
  return `${start.getUTCMonth() === end.getUTCMonth() ? start.getUTCDate() : longDayMonth.format(start)} au ${longDayMonth.format(end)}`;
}
