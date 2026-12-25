import { unstable_rethrow } from "next/navigation";
import { Notice } from "@/components/ui/Notice";
import { api } from "@/lib/api/server";
import type { ReminderPauseDto } from "@/lib/api/reminderPause";
import { logError } from "@/lib/logger";
import { todayInTimezone } from "@/lib/timezone";
import { ReminderPauseForm } from "./ReminderPauseForm";

/** Lit la pause en cours ; une lecture impossible n'empêche pas d'utiliser le reste des réglages. */
export async function ReminderPausePanel({ clubId, timezone }: { clubId: string; timezone: string }) {
  let pause: ReminderPauseDto | null;
  try {
    pause = await api.reminderPause.get(clubId);
  } catch (error) {
    unstable_rethrow(error); // redirection /login sur 401 : ne jamais l'avaler
    logError("Lecture de la pause des rappels échouée", error, { clubId });
    return <Notice tone="warning" title="Pause des rappels indisponible">Rechargez la page dans quelques instants.</Notice>;
  }
  return <ReminderPauseForm clubId={clubId} today={todayInTimezone(timezone)} initialPause={pause} />;
}
