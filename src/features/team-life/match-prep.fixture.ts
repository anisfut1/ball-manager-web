import type { MatchTeamLifeDto } from "@/lib/api/teamLife";

type Roster = MatchTeamLifeDto["availability"]["roster"];
type Convocation = NonNullable<MatchTeamLifeDto["convocation"]>;
const who = (id: string, firstName: string) => ({ id, firstName, lastName: "Exemple", photoUrl: null });
export const NO_REMINDER = { used: 0, max: 3, nextAllowedAt: null, history: [] };

/** Match du samedi 9 janvier 2027, 15:00 à Paris ; quatre joueurs. Données fictives. */
export function matchData(over: Partial<MatchTeamLifeDto> = {}, match: Partial<MatchTeamLifeDto["match"]> = {}): MatchTeamLifeDto {
  const answers = { lina: "AVAILABLE", noa: "UNCERTAIN", emma: "UNAVAILABLE", tom: null } as const;
  const roster: Roster = [["lina", "Lina"], ["noa", "Noa"], ["emma", "Emma"], ["tom", "Tom"]].map(([id, name]) => ({ licencie: who(id!, name!), response: answers[id as keyof typeof answers], respondedAt: null }));
  return {
    match: { id: "m1", team: { id: "t13", name: "U13 F" }, startsAt: "2027-01-09T14:00:00.000Z", isHome: true, opponent: "Étoile du Port", venueName: "Gymnase municipal", venueAddress: "4 rue du Stade", status: "scheduled", ...match },
    canManage: true,
    matchClosed: false,
    availability: { openedAt: "2027-01-02T10:00:00.000Z", remindedAt: null, reminders: NO_REMINDER, counts: { available: 1, unavailable: 1, uncertain: 1, noResponse: 1, total: 4 }, roster },
    laundry: { assignee: null },
    conflicts: [],
    convocation: null,
    ...over,
  };
}

export function convocation(over: Partial<Convocation> = {}): Convocation {
  return {
    id: "c1",
    revision: 0,
    sentAt: null,
    draft: { licencieIds: ["lina", "noa"], meetingAt: "2027-01-09T13:00:00.000Z", meetingPoint: "Gymnase municipal", meetingVenueId: null, coachMessage: null },
    sent: null,
    hasUnsentChanges: false,
    remindedAt: null,
    reminders: NO_REMINDER,
    matchChanges: [],
    counts: { convoked: 0, confirmed: 0, declined: 0, pending: 0 },
    recipients: [],
    ...over,
  };
}

export const sentConvocation = (over: Partial<Convocation> = {}) =>
  convocation({
    revision: 1,
    sentAt: "2027-01-05T10:00:00.000Z",
    counts: { convoked: 3, confirmed: 1, declined: 1, pending: 1 },
    recipients: [
      { licencie: who("lina", "Lina"), response: "CONFIRMED", respondedAt: null },
      { licencie: who("emma", "Emma"), response: "DECLINED", respondedAt: null },
      { licencie: who("noa", "Noa"), response: "PENDING", respondedAt: null },
    ],
    ...over,
  });
