/** `error.details.reason` de l'API quand les liens personnels sont arrêtés (docs/PUBLIC_TABLE_ACCESS.md du back). */
const PERSONAL_LINKS_ENDED = "PERSONAL_LINKS_ENDED";

export function isPersonalLinksEnded(error: unknown): boolean {
  const details = (error as { details?: { reason?: unknown } | null } | null)?.details;
  return details?.reason === PERSONAL_LINKS_ENDED;
}

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** « 2027-01-31 » → « 31 janvier ». */
export function dayAndMonth(date: string): string {
  return DAY.format(new Date(`${date}T00:00:00Z`));
}
