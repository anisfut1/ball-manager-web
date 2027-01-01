import type { CandidateSlotDto, DerogationAvailabilityDto } from "@/lib/api/derogationRequests";
import { displayName } from "@/lib/ui/display-name";

type Lane = DerogationAvailabilityDto["venues"][number];
export type SlotRow =
  | { kind: "free"; key: string; time: string; text: string; /** Autre demande sur ce créneau : on peut quand même le choisir. */ pending: string | null; slot: CandidateSlotDto }
  | { kind: "busy"; key: string; time: string; text: string };

const at = (iso: string) => Date.parse(iso);
/** « U11 M contre Avenir du Canal » ; l'API peut ne connaître que l'un des deux. */
const who = (m: { teamName: string | null; opponentName: string | null }): string => [m.teamName, m.opponentName ? `contre ${displayName(m.opponentName)}` : null].filter(Boolean).join(" ") || "Match";

/** Pourquoi une heure est refusée, en mots. `localTime` : heure du club. */
export function refusal(slot: CandidateSlotDto, localTime: (iso: string) => string): string {
  const conflict = slot.conflicts[0];
  if (!conflict) return "Déjà passé";
  const hours = `${localTime(conflict.startAt)} à ${localTime(conflict.endAt)}`;
  if (conflict.type === "TEAM_MATCH") return `L'équipe joue déjà${conflict.opponentName ? ` contre ${displayName(conflict.opponentName)}` : ""}, ${hours}`;
  return at(conflict.startAt) > at(slot.startAt) ? `Trop court avant le match de ${localTime(conflict.startAt)}` : `${who(conflict)}, ${hours}`;
}

/**
 * La journée d'un gymnase, ligne par ligne : ce qui est pris, ce qui est libre et jusqu'à quand. Les heures pleines
 * d'abord, plus la première heure libre après un match ; `all` montre aussi les autres. Un refus garde sa raison, écrite une
 * fois pour les heures qui se suivent.
 */
export function slotRows(lane: Lane, { all, selected, localTime }: { all: boolean; selected: string | null; localTime: (iso: string) => string }): { rows: SlotRow[]; hidden: number } {
  const rows: (SlotRow & { order: number })[] = lane.existingMatches.map((m) => ({ kind: "busy", key: m.matchId, time: m.localStart, text: `${who(m)}, jusqu'à ${m.localEnd}`, order: at(m.startAt) }));
  let hidden = 0;
  let previous = "";
  for (const slot of [...lane.candidateStartTimes].sort((a, b) => at(a.startAt) - at(b.startAt))) {
    const start = at(slot.startAt);
    if (slot.available) {
      const first = previous !== "free";
      previous = "free";
      if (!all && !first && !slot.localStart.endsWith(":00") && slot.startAt !== selected) {
        hidden++;
        continue;
      }
      const next = lane.existingMatches.filter((m) => at(m.startAt) > start).sort((a, b) => at(a.startAt) - at(b.startAt))[0];
      const pending = slot.warnings[0];
      rows.push({ kind: "free", key: slot.startAt, time: slot.localStart, text: next ? `Libre jusqu'à ${next.localStart}` : "Libre", pending: pending ? `Demande en cours${pending.teamName ? `, ${pending.teamName}` : ""}` : null, slot, order: start });
      continue;
    }
    // Pendant un match du gymnase : sa ligne le dit déjà.
    if (lane.existingMatches.some((m) => at(m.startAt) <= start && start < at(m.endAt))) {
      previous = "match";
      continue;
    }
    const text = refusal(slot, localTime);
    if (previous !== text) rows.push({ kind: "busy", key: `refus-${slot.startAt}`, time: slot.localStart, text, order: start });
    previous = text;
  }
  // Une demande qu'aucune heure libre ne porte se voit quand même.
  for (const p of lane.pendingRequests) {
    if (lane.candidateStartTimes.some((c) => c.available && c.warnings.some((w) => w.requestId === p.requestId))) continue;
    rows.push({ kind: "busy", key: `demande-${p.requestId}`, time: p.localStart, text: `Demande en cours${p.teamName ? `, ${p.teamName}` : ""}, jusqu'à ${p.localEnd}`, order: at(p.startAt) });
  }
  return { rows: rows.sort((a, b) => a.order - b.order), hidden };
}
