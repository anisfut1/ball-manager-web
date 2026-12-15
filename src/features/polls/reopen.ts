import { ApiError } from "@/lib/api/client";
import type { PollDto } from "@/lib/api/polls";
import { dayOf, timeOf } from "@/features/team-life/labels";

/** « Rouvrir » : ni sur un brouillon, ni sur un sondage encore ouvert (clos, ou envoyé et échu). */
export function canReopen(poll: Pick<PollDto, "status" | "open">): boolean {
  return poll.status !== "draft" && !poll.open;
}

/** Garder la date de fin d'origine n'est possible que si elle est encore à venir. */
export function reopenChoice(poll: Pick<PollDto, "closesAt">, now: Date, timezone: string): { canKeep: boolean; keepLabel: string | null } {
  const canKeep = new Date(poll.closesAt).getTime() > now.getTime();
  return { canKeep, keepLabel: canKeep ? `Garder la date de fin (${dayOf(poll.closesAt, timezone)} à ${timeOf(poll.closesAt, timezone)})` : null };
}

export const REOPEN_PRESETS = [
  { id: "24h", label: "24 h", hours: 24 },
  { id: "3d", label: "3 jours", hours: 72 },
  { id: "1w", label: "1 semaine", hours: 168 },
  { id: "2w", label: "2 semaines", hours: 336 },
] as const;
export type ReopenPresetId = (typeof REOPEN_PRESETS)[number]["id"];

/** Instant ISO (à la minute) du raccourci, compté depuis `now`. */
export function closesAtFromPreset(preset: ReopenPresetId, now: Date): string {
  const hours = REOPEN_PRESETS.find((p) => p.id === preset)!.hours;
  const ms = now.getTime() + hours * 3_600_000;
  return new Date(Math.floor(ms / 60_000) * 60_000).toISOString();
}

const MESSAGES: Record<string, string> = {
  POLL_NOT_SENT: "Ce sondage n'a pas encore été envoyé : il ne peut pas être rouvert.",
  POLL_ALREADY_OPEN: "Ce sondage est déjà ouvert. Actualisez la page.",
  TOO_MANY_OPEN_TEAM_POLLS: "Cette équipe a déjà le maximum de sondages ouverts. Clôturez-en un avant de rouvrir celui-ci.",
  POLL_CLOSES_AT_REQUIRED: "La date de fin d'origine est passée. Choisissez une nouvelle date.",
  POLL_CLOSES_AT_PAST: "La date de fin doit être dans le futur.",
  CLOSES_AT_PAST: "La date de fin doit être dans le futur.",
};

/** Erreur du back traduite en phrase pour la boîte de dialogue. */
export function reopenErrorMessage(error: unknown): string {
  if (error instanceof ApiError && MESSAGES[error.code]) return MESSAGES[error.code]!;
  return "La réouverture a échoué. Réessayez dans un instant.";
}
