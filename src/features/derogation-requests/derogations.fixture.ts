import type { DerogationAvailabilityDto, DerogationContextDto, DerogationRequestDetailDto, DerogationRequestSummaryDto } from "@/lib/api/derogationRequests";

/** Données fictives, en 2099 pour ne jamais devenir « passées ». */
export const VENUES = [
  { id: "v1", name: "GYMNASE MUNICIPAL", city: null },
  { id: "v2", name: "HALLE DES SPORTS", city: null },
] as unknown as DerogationContextDto["venues"];

export const matchRef = (over: Partial<DerogationContextDto["eligibleMatches"][number]> = {}) => ({ id: "m1", numero: null, teamId: "t13", teamName: "U13 F", categoryLabel: null, opponentName: "AS DU MOULIN", isHome: true, matchDatetime: "2099-01-17T17:00:00.000Z", venueName: "GYMNASE MUNICIPAL", status: "scheduled", activeRequestId: null, ...over });

export const context = (over: Partial<DerogationContextDto> = {}): DerogationContextDto => ({ requesterDisplayName: "Alix", requesterNameSource: "LICENCIE", coordinatorsConfigured: true, canCreate: true, canManage: false, timezone: "Europe/Paris", venues: VENUES, eligibleMatches: [matchRef(), matchRef({ id: "m2", opponentName: "UNION DU LAC", isHome: false, activeRequestId: "r9" })], ...over });

export const request = (id: string, over: Partial<DerogationRequestSummaryDto> = {}): DerogationRequestSummaryDto => ({ id, status: "REQUESTED", match: matchRef(), requesterDisplayName: "Alix", createdByMe: true, originalScheduledAt: "2099-01-17T17:00:00.000Z", requestedStartAt: "2099-01-18T10:00:00.000Z", requestedEndAt: "2099-01-18T12:00:00.000Z", requestedVenue: VENUES[0]!, isCustomWeekday: false, needsCoordinatorAttention: true, lastMessage: null, lastMessageAt: "2027-01-04T10:00:00.000Z", createdAt: "2027-01-04T10:00:00.000Z", ...over });

export const detail = (over: Partial<DerogationRequestDetailDto> = {}): DerogationRequestDetailDto => ({ ...request("r1"), proposals: [], messages: [], permissions: { canMessage: true, canPropose: true, actions: ["CANCEL"], canSubmitOfficial: false }, officialSchedule: { currentScheduledAt: null, changedSinceRequest: false, matchesCurrentProposal: false }, ...over });

/** Créneaux de demi-heure en demi-heure, le 18 janvier 2099 (heure d'hiver). */
export function candidates(hours: string[], over: (time: string) => Partial<DerogationAvailabilityDto["venues"][number]["candidateStartTimes"][number]> = () => ({})) {
  const iso = (time: string, add = 0) => new Date(Date.parse(`2099-01-18T${time}:00+01:00`) + add * 3_600_000).toISOString();
  return hours.map((time) => ({ startAt: iso(time), endAt: iso(time, 2), localStart: time, localEnd: `${String(Number(time.slice(0, 2)) + 2).padStart(2, "0")}:${time.slice(3)}`, available: true, conflicts: [], warnings: [], ...over(time) }));
}
export const busyMatch = (id: string, start: string, end: string, teamName = "U11 M") => ({ matchId: id, teamName, opponentName: "AVENIR DU CANAL", startAt: `2099-01-18T${start}:00+01:00`, endAt: `2099-01-18T${end}:00+01:00`, localStart: start, localEnd: end });

export function availability(): DerogationAvailabilityDto {
  const nine = busyMatch("x", "09:00", "11:00");
  const conflict = { type: "VENUE_MATCH" as const, matchId: "x", teamName: nine.teamName, opponentName: nine.opponentName, startAt: nine.startAt, endAt: nine.endAt, venueName: null };
  return {
    matchType: "HOME",
    date: "2099-01-18",
    timezone: "Europe/Paris",
    rules: { durationMinutes: 120, slotStepMinutes: 30, earliestStart: "08:00", latestStart: "18:00", gridStart: "08:00", gridEnd: "18:00" },
    venues: [
      { venue: VENUES[0]!, existingMatches: [nine], pendingRequests: [], candidateStartTimes: candidates(["08:00", "08:30", "09:00", "10:30", "11:00", "11:30", "12:00"], (t) => (t < "11:00" ? { available: false, conflicts: [conflict] } : t === "12:00" ? { warnings: [{ type: "PENDING_REQUEST", requestId: "p", teamName: "U18 F", opponentName: null, startAt: "", endAt: "" }] } : {})) },
      { venue: VENUES[1]!, existingMatches: [], pendingRequests: [], candidateStartTimes: candidates(["09:00", "09:30"]) },
    ],
    awayCandidateStartTimes: [],
  };
}
