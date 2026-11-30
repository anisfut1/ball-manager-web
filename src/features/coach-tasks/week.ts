/** Semaines du lundi au dimanche, désignées par leur lundi (`AAAA-MM-JJ`). */

const DAY_MS = 86_400_000;

function toUtc(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function shiftWeek(week: string, weeks: number): string {
  return new Date(toUtc(week) + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

/** « du 30 nov. au 6 déc. » */
export function weekRangeLabel(week: string): string {
  const start = new Date(toUtc(week));
  const end = new Date(toUtc(week) + 6 * DAY_MS);
  return `du ${dayMonth.format(start)} au ${dayMonth.format(end)}`;
}
