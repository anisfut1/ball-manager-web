const DAY_MS = 24 * 3_600_000;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

/** Même règle que l'API : une invitation par personne et par 24 h. */
export function invitedRecently(invitedAt: string | null, now: number = Date.now()): boolean {
  return invitedAt !== null && now - new Date(invitedAt).getTime() < DAY_MS;
}

export function invitedLabel(invitedAt: string): string {
  return `invité le ${dateFormat.format(new Date(invitedAt))}`;
}
