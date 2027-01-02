import { addDaysToDateString } from "@/lib/timezone";
import type { ReminderPauseDto } from "@/lib/api/reminderPause";
import { closureDates } from "./venue-closures";

const dayLabel = (date: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/** « En marche », « En pause, reprise le lundi 4 janvier », « Prévue du 8 au 21 février, reprise le… » */
export function pauseText(pause: ReminderPauseDto | null): string {
  if (!pause) return "En marche";
  const resume = `reprise le ${dayLabel(pause.resumeOn)}`;
  if (pause.active) return `En pause, ${resume}`;
  const last = addDaysToDateString(pause.resumeOn, -1);
  return `Prévue ${last === pause.from ? "le " : ""}${closureDates(pause.from, last)}, ${resume}`;
}
