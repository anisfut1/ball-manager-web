import { describe, expect, it } from "vitest";
import { availability, busyMatch, candidates } from "./derogations.fixture";
import { refusal, slotRows } from "./slot-rows";

const localTime = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
const read = (lane: Parameters<typeof slotRows>[0], all = false, selected: string | null = null) => {
  const { rows, hidden } = slotRows(lane, { all, selected, localTime });
  return { hidden, rows: rows.map((r) => `${r.time} ${r.kind === "free" ? "○" : "·"} ${r.text}${r.kind === "free" && r.pending ? ` (${r.pending})` : ""}`) };
};

describe("la journée d'un gymnase", () => {
  it("match, heures refusées avec leur raison, libre jusqu'à quand, autre demande signalée", () => {
    expect(read(availability().venues[0]!)).toEqual({
      hidden: 1,
      rows: ["08:00 · Trop court avant le match de 09:00", "09:00 · U11 M contre Avenir du Canal, jusqu'à 11:00", "11:00 ○ Libre", "12:00 ○ Libre (Demande en cours, U18 F)"],
    });
  });

  it("autre demande à une heure sans créneau libre : elle se voit quand même", () => {
    const { matchId: requestId, ...p } = busyMatch("p2", "08:30", "10:30", "U18 F");
    expect(read({ ...availability().venues[0]!, pendingRequests: [{ requestId, ...p }] }).rows).toContain("08:30 · Demande en cours, U18 F, jusqu'à 10:30");
  });

  it("aucun créneau libre ne disparaît : les demi-heures se montrent, celle qui est choisie reste visible", () => {
    const lane = availability().venues[0]!;
    const free = lane.candidateStartTimes.filter((c) => c.available);
    expect(read(lane, true).rows.filter((r) => r.includes("○"))).toHaveLength(free.length);
    expect(read(lane, false, free[1]!.startAt)).toMatchObject({ hidden: 0 });
  });

  it("première heure libre après un match, même à la demie ; libre jusqu'au match suivant", () => {
    const lane = { ...availability().venues[1]!, existingMatches: [busyMatch("a", "09:30", "11:30"), busyMatch("b", "15:00", "17:00")], candidateStartTimes: candidates(["11:30", "12:00", "12:30", "13:00"]) };
    expect(read(lane)).toEqual({ hidden: 1, rows: ["09:30 · U11 M contre Avenir du Canal, jusqu'à 11:30", "11:30 ○ Libre jusqu'à 15:00", "12:00 ○ Libre jusqu'à 15:00", "13:00 ○ Libre jusqu'à 15:00", "15:00 · U11 M contre Avenir du Canal, jusqu'à 17:00"] });
  });

  it("l'équipe joue déjà ailleurs ; heure passée", () => {
    const [slot] = candidates(["14:00"], () => ({ available: false, conflicts: [{ type: "TEAM_MATCH", matchId: "z", teamName: "U13 F", opponentName: "UNION DU LAC", startAt: "2099-01-18T13:00:00Z", endAt: "2099-01-18T15:00:00Z", venueName: null }] }));
    expect(refusal(slot!, localTime)).toBe("L'équipe joue déjà contre Union du Lac, 14:00 à 16:00");
    expect(refusal({ ...slot!, conflicts: [] }, localTime)).toBe("Déjà passé");
  });
});
