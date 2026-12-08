/** Formats de l'historique de la checklist, dans le fuseau du club. */

/** « lundi 30 novembre 2026 » */
export function formatEventDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(iso));
}

/** « 14:32:05 » : à la seconde, pour distinguer coche / décoche / recoche rapprochées. */
export function formatEventTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone }).format(new Date(iso));
}
