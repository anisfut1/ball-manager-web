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

/** « Jusqu'à 19:00 » aujourd'hui, « Jusqu'à demain, 19:00 », « Jusqu'à dimanche, 19:00 » dans les 6 jours, puis la date. */
export function untilLabel(iso: string, timezone: string, now: Date = new Date()): string {
  const key = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: timezone });
  const date = new Date(iso);
  const days = Math.round((Date.parse(key(date)) - Date.parse(key(now))) / 86_400_000);
  const time = date.toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `Jusqu'à ${time}`;
  if (days === 1) return `Jusqu'à demain, ${time}`;
  if (days > 1 && days < 7) return `Jusqu'à ${date.toLocaleDateString("fr-FR", { timeZone: timezone, weekday: "long" })}, ${time}`;
  return `Jusqu'au ${formatDateTime(iso, timezone)}`;
}

/**
 * Titre du sondage s'il existe, puis la question en texte secondaire. Sans titre (anciens sondages,
 * ou titre vide après nettoyage) : la question seule, jamais répétée.
 */
export function pollHeading(poll: { title?: string | null; question: string }): { heading: string; sub: string | null } {
  const title = poll.title?.trim();
  return title ? { heading: title, sub: poll.question } : { heading: poll.question, sub: null };
}

export const STATUS_LABELS = { draft: "Brouillon", open: "Ouvert", closed: "Clos" } as const;
export type PollDisplayStatus = keyof typeof STATUS_LABELS;

/** Un sondage envoyé dont la date de fin est passée est « Clos », comme `open` côté back. */
export function displayStatus(poll: Pick<PollDto, "status" | "open">): PollDisplayStatus {
  return poll.status === "draft" ? "draft" : poll.open ? "open" : "closed";
}

export const STATUS_TONES: Record<PollDisplayStatus, BadgeTone> = { draft: "neutral", open: "success", closed: "neutral" };

/** Personnes dont on attend une réponse : ceux qui ont répondu (même un non joignable) plus les joignables sans réponse. */
export function expectedCount(answered: number, noResponse: number): number {
  return answered + noResponse;
}

/** Taux de réponse : répondu / attendus. Ne dépasse jamais 100 %, même quand un non joignable répond. */
export function responseRate(answered: number, noResponse: number): number {
  return percent(answered, expectedCount(answered, noResponse));
}

/** Taux entier en pourcentage (0 si le dénominateur est nul). */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n > 1 ? many : one}`;
}

export const ANSWER_TYPE_LABELS = { single: "Choix unique", multiple: "Choix multiple", text: "Texte libre" } as const;
export const AUDIENCE_LABELS = { all: "tous les licenciés", categories: "catégories", teams: "équipes", staff: "Staff (ancienne définition, coachs compris)" } as const;
export const GROUP_LABELS = { staff: "Staff", coaches: "Coachs" } as const;

/** Audience en une phrase : groupes (Staff, Coachs) avant les catégories ; ancien « staff » signalé. */
export function audienceLabel(audience: { type: keyof typeof AUDIENCE_LABELS; categories: readonly (string | null)[]; groups?: readonly ("staff" | "coaches")[] }): string {
  if (audience.type !== "categories") return AUDIENCE_LABELS[audience.type];
  const parts = [...(["staff", "coaches"] as const).filter((g) => audience.groups?.includes(g)).map((g) => GROUP_LABELS[g]), ...audience.categories.map((c) => c ?? "Sans catégorie")];
  return parts.length ? `catégories et groupes (${parts.join(", ")})` : AUDIENCE_LABELS.categories;
}
