import type { ApiFetcher } from "./client";
import type { components } from "./generated/schema";

/** Pause des rappels automatiques du club (docs/PUSH.md du back). `null` : aucune pause en cours ni à venir. */
export type ReminderPauseDto = components["schemas"]["ReminderPauseDto"];
export type SetReminderPauseDto = components["schemas"]["SetReminderPauseDto"];
type State = components["schemas"]["ReminderPauseStateDto"];

const path = (clubId: string) => `/v1/clubs/${clubId}/reminders-pause`;

export async function getReminderPause(fetcher: ApiFetcher, clubId: string): Promise<ReminderPauseDto | null> {
  return (await fetcher<State>(path(clubId))).pause;
}

export async function setReminderPause(fetcher: ApiFetcher, clubId: string, body: SetReminderPauseDto): Promise<ReminderPauseDto | null> {
  return (await fetcher<State>(path(clubId), { method: "PUT", body })).pause;
}

export async function endReminderPause(fetcher: ApiFetcher, clubId: string): Promise<void> {
  await fetcher<State>(path(clubId), { method: "DELETE" });
}
