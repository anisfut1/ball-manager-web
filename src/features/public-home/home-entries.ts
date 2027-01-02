import type { PublicHomeDto } from "@/lib/api/publicHome";
import type { ActionCenterActionDto, ActionCenterDto } from "@/lib/api/teamLife";
import { buildAgenda, type AgendaItem } from "@/features/team-life/agenda";

export type EntryAction = Exclude<ActionCenterActionDto, { type: "CLUB_POLL" }>;
export type PollAction = Extract<ActionCenterActionDto, { type: "CLUB_POLL" }>;
type Duty = PublicHomeDto["tableDuties"][number];

/** Un rendez-vous de « Mon planning » : un match ou une séance, avec tout ce qui le concerne. Jamais deux fois le même. */
export interface HomeEntry {
  /** `M:<match>` ou `T:<séance>`. */
  key: string;
  at: string | null;
  /** Ce qu'en dit l'agenda ; `null` : une action ou un poste de table dont l'agenda ne parle pas. */
  item: AgendaItem | null;
  actions: EntryAction[];
  /** Postes de table que la personne tient pour ce match. */
  duties: Duty[];
}

const isTraining = (a: EntryAction): a is Extract<EntryAction, { type: "TRAINING_RESPONSE" | "COACH_TRAINING_SUMMARY" }> => a.type === "TRAINING_RESPONSE" || a.type === "COACH_TRAINING_SUMMARY";
const agendaKey = (item: AgendaItem) => (item.kind === "MATCH" ? `M:${item.entry.match.id}` : `${item.event.kind === "MATCH" ? "M" : "T"}:${item.event.id}`);

/** Réunit l'agenda, les actions et les postes de table en une seule liste, dans l'ordre du calendrier (plan 42). Même fonction dans l'app. */
export function buildEntries(home: Pick<PublicHomeDto, "upcoming" | "tableDuties">, center: Pick<ActionCenterDto, "people" | "upcoming" | "actions"> | null): HomeEntry[] {
  const entries = new Map<string, HomeEntry>();
  const entryOf = (key: string, at: string | null, item: AgendaItem | null = null) => {
    let entry = entries.get(key);
    if (!entry) entries.set(key, (entry = { key, at, item, actions: [], duties: [] }));
    return entry;
  };
  for (const item of buildAgenda(home, center)) entryOf(agendaKey(item), item.at, item);
  for (const action of center?.actions ?? []) {
    if (action.type === "CLUB_POLL") continue;
    const entry = isTraining(action) ? entryOf(`T:${action.training.id}`, action.training.startsAt) : entryOf(`M:${action.match.id}`, action.match.startsAt);
    entry.actions.push(action);
  }
  for (const duty of home.tableDuties) entryOf(`M:${duty.matchId}`, duty.matchDatetime).duties.push(duty);
  // Sans date (match à confirmer) : à la fin.
  return [...entries.values()].sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));
}

/** Le match de la photo : le premier à venir. Reporté ou annulé, il ne se compte pas à rebours et reste dans la liste. */
export function nextMatchEntry(entries: readonly HomeEntry[], now: Date): (HomeEntry & { item: Extract<AgendaItem, { kind: "MATCH" }> }) | null {
  for (const entry of entries) {
    const { item } = entry;
    if (item?.kind !== "MATCH") continue;
    const { status, scoreHome, matchDatetime } = item.entry.match;
    if (status !== "postponed" && status !== "cancelled" && scoreHome === null && (matchDatetime ?? "") >= now.toISOString()) return { ...entry, item };
  }
  return null;
}
