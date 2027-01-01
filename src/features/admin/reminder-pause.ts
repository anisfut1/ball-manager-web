import type { ReminderPauseDto } from "@/lib/api/reminderPause";

export const dayLabel = (date: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/** « En marche », « En pause, reprise le lundi 4 janvier », « Prévue du lundi 28 décembre, reprise le… » */
export function pauseText(pause: ReminderPauseDto | null): string {
  if (!pause) return "En marche";
  return pause.active ? `En pause, reprise le ${dayLabel(pause.resumeOn)}` : `Prévue du ${dayLabel(pause.from)}, reprise le ${dayLabel(pause.resumeOn)}`;
}
