import type { VenueClosurePeriod } from "@/lib/api/members";

export const PERIOD_LABELS: Record<VenueClosurePeriod, string> = {
  day: "Toute la journée",
  morning: "Le matin (avant 13 h)",
  afternoon: "L'après-midi (dès 13 h)",
};

/** « samedi 7 novembre » ; « du 7 au 9 novembre », « du 30 décembre au 2 janvier » pour une période. */
export function closureDates(startDate: string, endDate: string): string {
  const fmt = (key: string, options: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", ...options });
  if (startDate === endDate) return fmt(startDate, { weekday: "long", day: "numeric", month: "long" });
  const sameMonth = startDate.slice(0, 7) === endDate.slice(0, 7);
  return `du ${fmt(startDate, { day: "numeric", ...(sameMonth ? {} : { month: "long" }) })} au ${fmt(endDate, { day: "numeric", month: "long" })}`;
}
