import { ApiError } from "@/lib/api/client";
import type { PollDto } from "@/lib/api/polls";
import type { Say } from "@/lib/ui/tone";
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

const messages = (say: Say): Record<string, string> => ({
  POLL_NOT_SENT: "Ce sondage n'a pas encore été envoyé : il ne peut pas être rouvert.",
  POLL_ALREADY_OPEN: "Ce sondage est déjà ouvert.",
  TOO_MANY_OPEN_TEAM_POLLS: say("Cette équipe a déjà le maximum de sondages ouverts. Clos-en un avant de rouvrir celui-ci.", "Cette équipe a déjà le maximum de sondages ouverts. Fermez-en un avant de rouvrir celui-ci."),
  POLL_CLOSES_AT_REQUIRED: say("La date de fin est passée : choisis-en une autre.", "La date de fin est passée : choisissez-en une autre."),
  POLL_CLOSES_AT_PAST: "La date de fin doit être à venir.",
  CLOSES_AT_PAST: "La date de fin doit être à venir.",
});

/** Erreur du back traduite en phrase pour la boîte de dialogue. */
export function reopenErrorMessage(error: unknown, say: Say): string {
  const known = error instanceof ApiError ? messages(say)[error.code] : undefined;
  return known ?? say("Le sondage n'a pas pu être rouvert. Réessaie dans un instant.", "Le sondage n'a pas pu être rouvert. Réessayez dans un instant.");
}
