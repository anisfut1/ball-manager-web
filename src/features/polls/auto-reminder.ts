import { dayOf, timeOf } from "@/features/team-life/labels";

/**
 * Heure de la relance automatique annoncée AVANT l'envoi (l'API donne la vraie, `nextAutoReminderAt`, après).
 * Même règle que l'API (`polls/auto-reminder.ts`) : 48 h avant la fin, au plus tôt 24 h après l'envoi, rien à moins de
 * 12 h de la fin (sondage de moins de 36 h), jamais la nuit.
 */
const HOUR = 3_600_000;
const QUIET_BEFORE = 7;
const QUIET_FROM = 22;

const hourIn = (at: number, timezone: string): number => Number(new Date(at).toLocaleTimeString("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).slice(0, 2));

/** `null` : sondage trop court. */
export function autoReminderAt(closesAt: string, now: Date, timezone: string): string | null {
  const end = Date.parse(closesAt);
  let at = Math.max(end - 48 * HOUR, now.getTime() + 24 * HOUR);
  if (end - at < 12 * HOUR) return null;
  const isQuiet = (t: number) => hourIn(t, timezone) >= QUIET_FROM || hourIn(t, timezone) < QUIET_BEFORE;
  // De quart d'heure en quart d'heure, comme l'API : 7 h pile au plus tard le lendemain matin.
  while (isQuiet(at)) at = (Math.floor(at / (HOUR / 4)) + 1) * (HOUR / 4);
  return end - at > 2 * HOUR ? new Date(at).toISOString() : null;
}

/** Texte sous « Relance automatique » ; `closesAt` nul tant que la fin n'est pas choisie. */
export function autoReminderText(closesAt: string | null, now: Date, timezone: string, informal = false): { text: string; tooShort: boolean } {
  if (!closesAt || Date.parse(closesAt) <= now.getTime()) return { text: informal ? "48 h avant la fin, à ceux qui n'ont pas répondu." : "48 h avant la clôture, aux licenciés sans réponse.", tooShort: false };
  const at = autoReminderAt(closesAt, now, timezone);
  if (!at) return { text: `Trop court pour une relance automatique. ${informal ? "Tu pourras" : "Vous pourrez"} relancer à la main.`, tooShort: true };
  // Fin proche : l'heure dépend du moment de l'envoi, on ne promet pas une heure qui aura changé.
  if (Date.parse(closesAt) - 48 * HOUR < now.getTime() + 24 * HOUR) return { text: `Environ 24 h après l'envoi, ${informal ? "à ceux qui n'ont pas répondu" : "aux licenciés sans réponse"}.`, tooShort: false };
  const when = `${dayOf(at, timezone)} à ${timeOf(at, timezone)}`;
  return { text: `${when.charAt(0).toLocaleUpperCase("fr")}${when.slice(1)}, ${informal ? "à ceux qui n'ont pas répondu" : "aux licenciés sans réponse"}.`, tooShort: false };
}
