import type { BadgeTone } from "@/components/ui/Badge";
import type { PollDto } from "@/lib/api/polls";

/** Dates des sondages : toujours au fuseau du club, format français court (« 8 janv., 18:02 »). */
export function formatDateTime(iso: string, timezone: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString("fr-FR", { timeZone: timezone, day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

export function formatDay(iso: string, timezone: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { timeZone: timezone, day: "numeric", month: "long" });
}

export const STATUS_LABELS = { draft: "Brouillon", open: "Ouvert", closed: "Clos" } as const;
export type PollDisplayStatus = keyof typeof STATUS_LABELS;

/** Un sondage envoyé dont la date de fin est passée est « Clos », comme `open` côté back. */
export function displayStatus(poll: Pick<PollDto, "status" | "open">): PollDisplayStatus {
  return poll.status === "draft" ? "draft" : poll.open ? "open" : "closed";
}

export const STATUS_TONES: Record<PollDisplayStatus, BadgeTone> = { draft: "neutral", open: "success", closed: "neutral" };

/** Taux entier en pourcentage (0 si personne n'est joignable). */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n > 1 ? many : one}`;
}

export const ANSWER_TYPE_LABELS = { single: "Choix unique", multiple: "Choix multiple", text: "Texte libre" } as const;
export const AUDIENCE_LABELS = { all: "tous les licenciés", categories: "catégories", teams: "équipes", staff: "staff" } as const;
