import type { VenueClosurePeriod } from "@/lib/api/members";

export const PERIOD_LABELS: Record<VenueClosurePeriod, string> = {
  day: "Journée entière",
  morning: "Matin (avant 13 h)",
  afternoon: "Après-midi (dès 13 h)",
};

/** « samedi 7 novembre » ; « du 7 au 9 novembre » pour une période. */
export function closureDates(startDate: string, endDate: string): string {
  const fmt = (key: string, options: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", ...options });
  if (startDate === endDate) return fmt(startDate, { weekday: "long", day: "numeric", month: "long" });
  return `du ${fmt(startDate, { day: "numeric", month: "long" })} au ${fmt(endDate, { day: "numeric", month: "long" })}`;
}
